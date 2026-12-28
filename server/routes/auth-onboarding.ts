import fp from 'fastify-plugin';
import {
  ExpectedAuthError,
  buildAuthErrorRedirectUrl,
  getAuthorizationDeniedError,
  isExpiredSessionError,
} from '../auth/errors.js';
import {
  COOKIE_OPTIONS,
  ENCRYPTED_COOKIE_REQUEST_DECORATOR,
  ENCRYPTION_KEY_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  type EncryptedSessionData,
} from '../encrypted-session.js';

// @ts-ignore
async function authPlugin(fastify) {
  // Routes and OIDC discovery are handled by auth-mock.ts in mock mode.
  if (fastify.config.MOCK_AUTH === 'true') return;

  const { OIDC_ISSUER, OIDC_CLIENT_ID, OIDC_REDIRECT_URI, OIDC_SCOPES, POST_LOGIN_REDIRECT } = fastify.config;

  // Make onboarding issuer configuration globally available
  const issuerConfiguration = await fastify.discoverIssuerConfiguration(OIDC_ISSUER);
  fastify.decorate('issuerConfiguration', issuerConfiguration);

  const authRateLimit = {
    rateLimit: {
      max: 20,
      timeWindow: '1 minute',
      // @ts-ignore
      keyGenerator: (req) => req.encryptedSession?.get('onboarding_accessToken') ?? req.ip,
    },
  };

  // @ts-ignore
  fastify.get('/auth/onboarding/login', { config: authRateLimit }, async function (req, reply) {
    const redirectUri = await fastify.prepareOidcLoginRedirect(
      req,
      {
        ...issuerConfiguration,
        clientId: OIDC_CLIENT_ID,
        redirectUri: OIDC_REDIRECT_URI,
        scopes: OIDC_SCOPES,
      },
      'onboarding',
    );

    return reply.redirect(redirectUri);
  });

  // @ts-ignore
  fastify.get('/auth/onboarding/callback', { config: authRateLimit }, async function (req, reply) {
    let callbackResult;
    try {
      callbackResult = await fastify.handleOidcCallback(req, 'onboarding');
    } catch (error) {
      const deniedError = getAuthorizationDeniedError(error);
      if (deniedError && error instanceof ExpectedAuthError) {
        req.log.info({ code: error.code, ...error.context }, error.message);
        return reply.redirect(buildAuthErrorRedirectUrl(POST_LOGIN_REDIRECT, deniedError));
      }
      throw error;
    }

    // Replace the principal and session ID together, invalidating all older auth work.
    await req.encryptedSession.mutate(
      (session: EncryptedSessionData) => {
        session.clear();
        session.set('onboarding_accessToken', callbackResult.accessToken);
        session.set('onboarding_refreshToken', callbackResult.refreshToken);
        session.set('onboarding_userInfo', callbackResult.userInfo);
        if (callbackResult.expiresAt) session.set('onboarding_tokenExpiresAt', callbackResult.expiresAt);
      },
      { regenerate: true },
    );

    return reply.redirect(POST_LOGIN_REDIRECT + callbackResult.postLoginRedirectRoute);
  });

  // @ts-expect-error - Fastify plugin route handler typing needs refinement
  fastify.get('/auth/onboarding/me', { config: authRateLimit }, async function (req, reply) {
    const accessToken = req.encryptedSession.get('onboarding_accessToken');
    const userInfo = req.encryptedSession.get('onboarding_userInfo');
    const tokenExpiresAt = req.encryptedSession.get('onboarding_tokenExpiresAt');

    const isAuthenticated = Boolean(accessToken);
    const user = isAuthenticated ? userInfo : null;
    return reply.send({ isAuthenticated, user, tokenExpiresAt: tokenExpiresAt ?? null });
  });

  fastify.post(
    '/auth/onboarding/refresh',
    { onRequest: fastify.validateCsrfOrigin, config: authRateLimit },
    // @ts-expect-error - Fastify plugin route handler typing needs refinement
    async function (req, reply) {
      const { refreshToken, accessToken, hasOnboardingData } = await req.encryptedSession.mutate(
        (session: EncryptedSessionData) => {
          const currentRefreshToken = session.get('onboarding_refreshToken');
          const currentAccessToken = session.get('onboarding_accessToken');
          return {
            refreshToken: currentRefreshToken,
            accessToken: currentAccessToken,
            hasOnboardingData: Boolean(
              currentAccessToken || session.get('onboarding_userInfo') || session.get('onboarding_tokenExpiresAt'),
            ),
          };
        },
      );
      const requireCurrentCredential = (session: EncryptedSessionData) => {
        if (
          session.get('onboarding_refreshToken') !== refreshToken ||
          session.get('onboarding_accessToken') !== accessToken
        ) {
          throw new ExpectedAuthError('The onboarding credential was replaced.', {
            code: 'session_expired',
            statusCode: 401,
            publicMessage: 'Session expired.',
          });
        }
      };
      const clearCurrentSession = () =>
        req.encryptedSession.mutate(
          (session: EncryptedSessionData) => {
            requireCurrentCredential(session);
            session.clear();
          },
          { regenerate: true },
        );
      if (!refreshToken) {
        if (hasOnboardingData) await clearCurrentSession();
        return reply.unauthorized('Session expired without token refresh capability.');
      }

      req.log.info('Attempting onboarding token refresh');

      const issuerConfiguration = fastify.issuerConfiguration;

      let refreshedTokenData;
      try {
        refreshedTokenData = await fastify.refreshAuthTokens(refreshToken, {
          tokenEndpoint: issuerConfiguration.tokenEndpoint,
          clientId: OIDC_CLIENT_ID,
          scopes: OIDC_SCOPES,
        });
      } catch (error) {
        if (isExpiredSessionError(error)) {
          await clearCurrentSession();
        }
        throw error;
      }

      req.log.info('Token refresh successful; updating the session.');

      await req.encryptedSession.mutate((session: EncryptedSessionData) => {
        requireCurrentCredential(session);
        session.set('onboarding_accessToken', refreshedTokenData.accessToken);
        if (refreshedTokenData.refreshToken) {
          session.set('onboarding_refreshToken', refreshedTokenData.refreshToken);
        }
        if (refreshedTokenData.expiresIn) {
          session.set('onboarding_tokenExpiresAt', Date.now() + refreshedTokenData.expiresIn * 1000);
        } else {
          session.delete('onboarding_tokenExpiresAt');
        }
      });

      req.log.info('Token refresh successful and session updated; continuing with the HTTP request.');

      return reply.send({ success: true });
    },
  );

  fastify.post(
    '/auth/logout',
    { onRequest: fastify.validateCsrfOrigin, config: authRateLimit },
    // @ts-ignore
    async function (req, reply) {
      // TODO: Idp sign out flow

      try {
        await req.encryptedSession.mutate(() => {}, { destroy: true });
      } catch (error) {
        if (!isExpiredSessionError(error)) throw error;
      }

      // Delete the secure-session (encryption key) cookie
      req[ENCRYPTED_COOKIE_REQUEST_DECORATOR].delete();

      // Explicitly clear cookies from browser
      reply.clearCookie(SESSION_COOKIE_NAME, COOKIE_OPTIONS);
      reply.clearCookie(ENCRYPTION_KEY_COOKIE_NAME, COOKIE_OPTIONS);

      return reply.send({ message: 'Logged out' });
    },
  );
}

export default fp(authPlugin);
