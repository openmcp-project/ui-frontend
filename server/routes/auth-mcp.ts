import fp from 'fastify-plugin';
import {
  AuthConfigurationError,
  AuthUpstreamError,
  ExpectedAuthError,
  buildAuthErrorRedirectUrl,
  createMcpConfigurationFetchError,
  getAuthorizationDeniedError,
  isExpiredSessionError,
} from '../auth/errors.js';
import {
  isMcpCredentialContext,
  sameMcpContext,
  type McpContext,
  type OidcConfiguration,
} from '../auth/credential-context.js';
import type { EncryptedSessionData } from '../encrypted-session.js';

function normalizeMcpContext(query: Record<string, unknown>): McpContext {
  const { namespace, mcp: mcpName, idp: idpName, version } = query;
  if (idpName === undefined || idpName === '') return { kind: 'system' };
  if (
    typeof idpName !== 'string' ||
    typeof namespace !== 'string' ||
    !namespace ||
    typeof mcpName !== 'string' ||
    !mcpName ||
    (version !== undefined && version !== 'v1' && version !== 'v2')
  ) {
    throw new ExpectedAuthError('Invalid MCP identity-provider context.', {
      code: 'invalid_mcp_context',
      statusCode: 400,
      publicMessage: 'Invalid MCP identity-provider context.',
    });
  }
  return { kind: 'custom', namespace, mcpName, idpName, version: version === 'v2' ? 'v2' : 'v1' };
}

function sameScopes(left: string, right: string): boolean {
  const leftSet = new Set(left.split(' ').filter(Boolean));
  const rightSet = new Set(right.split(' ').filter(Boolean));
  return leftSet.size === rightSet.size && [...leftSet].every((scope) => rightSet.has(scope));
}

function clearMcpCredentials(session: EncryptedSessionData) {
  for (const key of [
    'mcp_accessToken',
    'mcp_refreshToken',
    'mcp_tokenExpiresAt',
    'mcp_credentialContext',
    'mcp_namespace',
    'mcp_name',
    'mcp_idp',
    'headlamp_kubeconfig',
    'headlamp_kubeconfigTemplate',
  ]) {
    session.delete(key);
  }
}

function reauthenticationRequired(reason?: string): ExpectedAuthError {
  return new ExpectedAuthError('The MCP credential context is no longer valid.', {
    code: 'mcp_reauthentication_required',
    statusCode: 401,
    publicMessage: 'MCP authentication required.',
    ...(reason && { context: { reason } }),
  });
}

// @ts-ignore
async function authPlugin(fastify) {
  // Routes and OIDC discovery are handled by auth-mock.ts in mock mode.
  if (fastify.config.MOCK_AUTH === 'true') return;

  const { OIDC_ISSUER, OIDC_CLIENT_ID_MCP, OIDC_REDIRECT_URI, OIDC_SCOPES, POST_LOGIN_REDIRECT } = fastify.config;

  // Make MCP issuer configuration globally available
  // TODO: This is a temporary solution until we have a proper way to manage multiple issuers
  const mcpIssuerConfiguration = await fastify.discoverIssuerConfiguration(OIDC_ISSUER);
  fastify.decorate('mcpIssuerConfiguration', mcpIssuerConfiguration);

  /**
   * Helper function to fetch custom IdP configuration via internal proxy.
   */
  // @ts-ignore
  const fetchCustomIdpConfig = async (req, namespace, mcpName, idpName, version) => {
    const isV2 = version === 'v2';
    const url = isV2
      ? `/api/onboarding/apis/core.open-control-plane.io/v2alpha1/namespaces/${encodeURIComponent(namespace)}/controlplanes/${encodeURIComponent(mcpName)}`
      : `/api/onboarding/apis/core.openmcp.cloud/v1alpha1/namespaces/${encodeURIComponent(namespace)}/managedcontrolplanes/${encodeURIComponent(mcpName)}`;

    let proxyResponse;
    try {
      proxyResponse = await fastify.inject({
        method: 'GET',
        url,
        headers: {
          ...(req.headers.cookie && { cookie: req.headers.cookie }),
          accept: 'application/json',
          'x-use-crate': 'true',
        },
      });
    } catch (cause) {
      throw new AuthUpstreamError('MCP configuration request failed.', {
        code: 'mcp_configuration_request_failed',
        statusCode: 503,
        publicMessage: 'Unable to load MCP configuration.',
        cause,
      });
    }

    if (proxyResponse.statusCode !== 200) {
      throw createMcpConfigurationFetchError(proxyResponse.statusCode);
    }

    let mcpDetails;
    try {
      mcpDetails = proxyResponse.json();
    } catch (cause) {
      throw new AuthUpstreamError('MCP configuration response contained invalid JSON.', {
        code: 'invalid_mcp_configuration_response',
        publicMessage: 'Unable to load MCP configuration.',
        context: { upstreamStatus: proxyResponse.statusCode },
        cause,
      });
    }

    if (isV2) {
      // @ts-ignore
      const idpConfig = mcpDetails.spec?.iam?.oidc?.extraProviders?.find((config) => config.name === idpName);
      if (!idpConfig) {
        throw new ExpectedAuthError(`Identity provider '${idpName}' was not found in MCP configuration.`, {
          code: 'identity_provider_not_found',
          statusCode: 404,
          publicMessage: 'Identity provider not found.',
          context: { idpName },
        });
      }
      if (!idpConfig.issuer || !idpConfig.clientID) {
        throw new AuthConfigurationError(`Identity provider '${idpName}' is incompletely configured.`, {
          code: 'incomplete_identity_provider_configuration',
          context: { idpName },
        });
      }
      const issuerConfiguration = await fastify.discoverIssuerConfiguration(idpConfig.issuer);

      return {
        clientId: idpConfig.clientID,
        extraScopes: idpConfig.extraScopes ?? [],
        issuerConfiguration,
      };
    }

    // @ts-ignore
    const idpConfig = mcpDetails.spec?.authentication?.identityProviders?.find((config) => config.name === idpName);
    if (!idpConfig) {
      throw new ExpectedAuthError(`Identity provider '${idpName}' was not found in MCP configuration.`, {
        code: 'identity_provider_not_found',
        statusCode: 404,
        publicMessage: 'Identity provider not found.',
        context: { idpName },
      });
    }
    if (!idpConfig.issuerURL || !idpConfig.clientID) {
      throw new AuthConfigurationError(`Identity provider '${idpName}' is incompletely configured.`, {
        code: 'incomplete_identity_provider_configuration',
        context: { idpName },
      });
    }
    const issuerConfiguration = await fastify.discoverIssuerConfiguration(idpConfig.issuerURL);

    return {
      clientId: idpConfig.clientID,
      extraScopes: idpConfig.clientConfig?.extraConfig?.['oidc-extra-scope']?.values ?? [],
      issuerConfiguration,
    };
  };

  /**
   * Resolves the IdP configuration (system IdP or a custom IdP).
   */
  // @ts-ignore
  const resolveIdpConfig = async (req, context: McpContext): Promise<OidcConfiguration> => {
    if (context.kind === 'custom') {
      const { namespace, mcpName, idpName, version } = context;
      const customIdpConfig = await fetchCustomIdpConfig(req, namespace, mcpName, idpName, version);

      // Merge default scopes with any extra scopes from custom IdP config
      const defaultScopes = OIDC_SCOPES.split(' ');
      const mergedScopes = Array.from(new Set([...defaultScopes, ...customIdpConfig.extraScopes]));

      return {
        ...customIdpConfig.issuerConfiguration,
        clientId: customIdpConfig.clientId,
        redirectUri: OIDC_REDIRECT_URI,
        scopes: mergedScopes.join(' '),
        mcpContext: context,
      };
    } else {
      // Return config of system identity provider
      return {
        ...mcpIssuerConfiguration,
        clientId: OIDC_CLIENT_ID_MCP,
        redirectUri: OIDC_REDIRECT_URI,
        scopes: OIDC_SCOPES,
        mcpContext: context,
      };
    }
  };

  const authRateLimit = {
    rateLimit: {
      max: 20,
      timeWindow: '1 minute',
      // @ts-ignore
      keyGenerator: (req) =>
        req.encryptedSession?.get('mcp_accessToken') ?? req.encryptedSession?.get('onboarding_accessToken') ?? req.ip,
    },
  };

  // @ts-ignore
  fastify.get('/auth/mcp/login', { config: authRateLimit }, async function (req, reply) {
    const credentialContext = await resolveIdpConfig(req, normalizeMcpContext(req.query));
    const redirectUri = await fastify.prepareOidcLoginRedirect(req, credentialContext, 'mcp');
    return reply.redirect(redirectUri);
  });

  // @ts-ignore
  fastify.get('/auth/mcp/callback', { config: authRateLimit }, async function (req, reply) {
    let callbackResult;
    try {
      callbackResult = await fastify.handleOidcCallback(req, 'mcp');
    } catch (error) {
      const deniedError = getAuthorizationDeniedError(error);
      if (deniedError && error instanceof ExpectedAuthError) {
        req.log.info({ code: error.code, ...error.context }, error.message);
        return reply.redirect(buildAuthErrorRedirectUrl(POST_LOGIN_REDIRECT, deniedError));
      }
      throw error;
    }

    // Publish only while the session that consumed this transaction is still active.
    await req.encryptedSession.mutate(
      (session: EncryptedSessionData) => {
        clearMcpCredentials(session);
        session.set('mcp_credentialContext', callbackResult.credentialContext);
        session.set('mcp_accessToken', callbackResult.accessToken);
        if (callbackResult.refreshToken) session.set('mcp_refreshToken', callbackResult.refreshToken);
        if (callbackResult.expiresAt) session.set('mcp_tokenExpiresAt', callbackResult.expiresAt);
      },
      { regenerate: true },
    );

    return reply.redirect(POST_LOGIN_REDIRECT + callbackResult.postLoginRedirectRoute);
  });

  // @ts-expect-error - Fastify plugin route handler typing needs refinement
  fastify.get('/auth/mcp/me', { config: authRateLimit }, async function (req, reply) {
    const context = normalizeMcpContext(req.query);
    const credentialContext = req.encryptedSession.get('mcp_credentialContext');
    const sessionAccessToken = req.encryptedSession.get('mcp_accessToken');
    const tokenExpiresAt = req.encryptedSession.get('mcp_tokenExpiresAt');
    const isAuthenticated =
      isMcpCredentialContext(credentialContext) &&
      sameMcpContext(credentialContext.mcpContext, context) &&
      Boolean(sessionAccessToken);
    return reply.send({ isAuthenticated, tokenExpiresAt: isAuthenticated ? (tokenExpiresAt ?? null) : null });
  });

  fastify.post(
    '/auth/mcp/refresh',
    { onRequest: fastify.validateCsrfOrigin, config: authRateLimit },
    // @ts-expect-error - Fastify plugin route handler typing needs refinement
    async function (req, reply) {
      const requestedContext = normalizeMcpContext(req.query);
      const { credentialContext, refreshToken, accessToken } = await req.encryptedSession.mutate(
        (session: EncryptedSessionData) => ({
          credentialContext: session.get('mcp_credentialContext'),
          refreshToken: session.get('mcp_refreshToken'),
          accessToken: session.get('mcp_accessToken'),
        }),
      );
      const isCurrentCredential = (session: EncryptedSessionData) =>
        session.get('mcp_refreshToken') === refreshToken &&
        session.get('mcp_accessToken') === accessToken &&
        JSON.stringify(session.get('mcp_credentialContext')) === JSON.stringify(credentialContext);
      const invalidateCredential = async (reason: string) => {
        await req.encryptedSession.mutate((session: EncryptedSessionData) => {
          if (isCurrentCredential(session)) clearMcpCredentials(session);
        });
        throw reauthenticationRequired(reason);
      };
      if (!refreshToken || !isMcpCredentialContext(credentialContext)) {
        return invalidateCredential('missing_credential_binding');
      }
      if (!sameMcpContext(credentialContext.mcpContext, requestedContext)) {
        throw reauthenticationRequired();
      }

      // Recheck revocation and metadata, but never send an old credential to a new destination.
      let current: OidcConfiguration;
      try {
        current = await resolveIdpConfig(req, credentialContext.mcpContext);
      } catch (error) {
        // The configuration proxy's 401 belongs to onboarding, so retain the MCP credential for a retry.
        if (
          error instanceof AuthConfigurationError ||
          (error instanceof ExpectedAuthError && [403, 404].includes(error.statusCode))
        ) {
          return invalidateCredential(error.code);
        }
        throw error;
      }
      if (
        current.issuer !== credentialContext.issuer ||
        current.clientId !== credentialContext.clientId ||
        current.authorizationEndpoint !== credentialContext.authorizationEndpoint ||
        current.tokenEndpoint !== credentialContext.tokenEndpoint ||
        !sameScopes(current.scopes, credentialContext.scopes)
      ) {
        return invalidateCredential('provider_configuration_changed');
      }

      let refreshedTokenData;
      try {
        refreshedTokenData = await fastify.refreshAuthTokens(refreshToken, credentialContext);
      } catch (error) {
        if (isExpiredSessionError(error)) {
          return invalidateCredential('session_expired');
        }
        throw error;
      }

      await req.encryptedSession.mutate((session: EncryptedSessionData) => {
        if (!isCurrentCredential(session)) throw reauthenticationRequired('credential_replaced');
        session.set('mcp_accessToken', refreshedTokenData.accessToken);
        if (refreshedTokenData.refreshToken) session.set('mcp_refreshToken', refreshedTokenData.refreshToken);
        // Retain the template; the proxy fills it with the current access token.
        session.delete('headlamp_kubeconfig');
        if (refreshedTokenData.expiresIn) {
          session.set('mcp_tokenExpiresAt', Date.now() + refreshedTokenData.expiresIn * 1000);
        } else {
          session.delete('mcp_tokenExpiresAt');
        }
      });

      req.log.info('MCP token refresh successful and session updated.');
      return reply.send({ success: true });
    },
  );
}

export default fp(authPlugin);
