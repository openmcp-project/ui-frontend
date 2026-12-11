import fp from 'fastify-plugin';
import { isExpiredSessionError } from '../auth/errors.js';
import {
  COOKIE_OPTIONS,
  ENCRYPTED_COOKIE_REQUEST_DECORATOR,
  ENCRYPTION_KEY_COOKIE_NAME,
  SESSION_COOKIE_NAME,
} from '../encrypted-session.js';

const stateSessionKey = 'oauthStateOnboarding';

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
        clientId: OIDC_CLIENT_ID,
        redirectUri: OIDC_REDIRECT_URI,
        scopes: OIDC_SCOPES,
      },
      issuerConfiguration.authorizationEndpoint,
      stateSessionKey,
    );

    return reply.redirect(redirectUri);
  });

  // @ts-ignore
  fastify.get('/auth/onboarding/callback', { config: authRateLimit }, async function (req, reply) {
    const callbackResult = await fastify.handleOidcCallback(
      req,
      {
        clientId: OIDC_CLIENT_ID,
        redirectUri: OIDC_REDIRECT_URI,
      },
      issuerConfiguration.tokenEndpoint,
      stateSessionKey,
    );

    // Regenerate session ID and encryption key to prevent session fixation (CWE-384)
    await req.encryptedSession.regenerate();

    await req.encryptedSession.set('onboarding_accessToken', callbackResult.accessToken);
    await req.encryptedSession.set('onboarding_refreshToken', callbackResult.refreshToken);
    await req.encryptedSession.set('onboarding_userInfo', callbackResult.userInfo);

    if (callbackResult.expiresAt) {
      await req.encryptedSession.set('onboarding_tokenExpiresAt', callbackResult.expiresAt);
    } else {
      await req.encryptedSession.delete('onboarding_tokenExpiresAt');
    }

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
      const refreshToken = req.encryptedSession.get('onboarding_refreshToken');
      if (!refreshToken) {
        await req.encryptedSession.clear();
        return reply.unauthorized('Session expired without token refresh capability.');
      }

      req.log.info('Attempting onboarding token refresh');

      const issuerConfiguration = fastify.issuerConfiguration;

      let refreshedTokenData;
      try {
        refreshedTokenData = await fastify.refreshAuthTokens(
          refreshToken,
          {
            clientId: OIDC_CLIENT_ID,
            scopes: OIDC_SCOPES,
          },
          issuerConfiguration.tokenEndpoint,
        );
      } catch (error) {
        if (isExpiredSessionError(error)) {
          await req.encryptedSession.clear();
        }
        throw error;
      }

      req.log.info('Token refresh successful; updating the session.');

      await req.encryptedSession.set('onboarding_accessToken', refreshedTokenData.accessToken);
      if (refreshedTokenData.refreshToken) {
        await req.encryptedSession.set('onboarding_refreshToken', refreshedTokenData.refreshToken);
      } else {
        await req.encryptedSession.delete('onboarding_refreshToken');
      }
      if (refreshedTokenData.expiresIn) {
        const newExpiresAt = Date.now() + refreshedTokenData.expiresIn * 1000;
        await req.encryptedSession.set('onboarding_tokenExpiresAt', newExpiresAt);
      } else {
        await req.encryptedSession.delete('onboarding_tokenExpiresAt');
      }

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

      // Clear encrypted session data
      await req.encryptedSession.clear();

      // Destroy the server-side session
      await req.session.destroy();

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
