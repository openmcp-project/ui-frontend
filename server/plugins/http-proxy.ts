import fp from 'fastify-plugin';
import httpProxy, { type FastifyHttpProxyOptions } from '@fastify/http-proxy';
import type { FastifyInstance, onRequestHookHandler } from 'fastify';
import type { IncomingHttpHeaders } from 'node:http';
import { isMcpCredentialContext, sameMcpContext, type McpContext } from '../auth/credential-context.js';
import type { EncryptedSessionData } from '../encrypted-session.js';

const BLOCKED_PATH_PATTERN = /:\/\/|%2e%2e/i;
const proxyAuthorization = Symbol('proxyAuthorization');

type ProxySession = {
  get(key: 'onboarding_accessToken' | 'mcp_accessToken' | 'headlamp_kubeconfigTemplate'): string | undefined;
  get(key: 'mcp_credentialContext'): unknown;
  get(key: 'onboarding_userInfo'): { email?: string } | undefined;
  mutate<T>(change: (session: EncryptedSessionData) => T): Promise<T>;
};

type RewriteRequestHeaders = NonNullable<NonNullable<FastifyHttpProxyOptions['replyOptions']>['rewriteRequestHeaders']>;

function parseCrateSelector(value: string | string[] | undefined): boolean | undefined {
  if (value === undefined || value === '') return false;
  // ui-backend parses nonempty X-use-crate values with Go's strconv.ParseBool.
  if (typeof value === 'string') {
    if (['1', 't', 'T', 'true', 'TRUE', 'True'].includes(value)) return true;
    if (['0', 'f', 'F', 'false', 'FALSE', 'False'].includes(value)) return false;
  }
  return undefined;
}

function parseMcpTargetContext(headers: IncomingHttpHeaders): McpContext | undefined {
  const idp = headers['x-mcp-idp'];
  if (idp === undefined || idp === '') return { kind: 'system' };
  const project = headers['x-project'];
  const workspace = headers['x-workspace'];
  const mcpName = headers['x-mcp'];
  const version = headers['x-mcp-version'];
  if (
    typeof idp !== 'string' ||
    typeof project !== 'string' ||
    !project ||
    typeof workspace !== 'string' ||
    !workspace ||
    typeof mcpName !== 'string' ||
    !mcpName ||
    (version !== undefined && version !== '' && version !== 'v1' && version !== 'v2')
  ) {
    return undefined;
  }
  return {
    kind: 'custom',
    namespace: `project-${project}--ws-${workspace}`,
    mcpName,
    idpName: idp,
    version: version === 'v2' ? 'v2' : 'v1',
  };
}

function proxyPlugin(fastify: FastifyInstance) {
  const { API_BACKEND_URL, GRAPHQL_BACKEND_URL, HEADLAMP_UPSTREAM_URL, MOCK_AUTH } = fastify.getDecorator<{
    API_BACKEND_URL: string;
    GRAPHQL_BACKEND_URL: string;
    HEADLAMP_UPSTREAM_URL?: string;
    MOCK_AUTH?: string;
  }>('config');

  const canUseMcpCredentials = (
    session: { get(key: 'mcp_credentialContext'): unknown },
    headers?: IncomingHttpHeaders,
  ) => {
    if (MOCK_AUTH === 'true') return true;
    const credentialContext = session.get('mcp_credentialContext');
    if (!isMcpCredentialContext(credentialContext)) return false;
    if (!headers) return true;
    const target = parseMcpTargetContext(headers);
    return target !== undefined && sameMcpContext(credentialContext.mcpContext, target);
  };

  fastify.decorateRequest(proxyAuthorization, '');
  fastify.addHook('onRequest', async (req, reply) => {
    const pathname = req.url.split('?')[0];
    if (BLOCKED_PATH_PATTERN.test(pathname)) {
      reply.code(400).send();
      return;
    }
  });

  // Leave compression to the BFF and keep browser session cookies inside it.
  const stripBrowserHeaders = (headers: IncomingHttpHeaders) => {
    const { 'accept-encoding': _, cookie: _cookie, ...rest } = headers;
    return rest;
  };

  const replyOptions: FastifyHttpProxyOptions['replyOptions'] = {
    rewriteRequestHeaders: (req, headers) => ({
      ...stripBrowserHeaders(headers),
      authorization: req.getDecorator<string>(proxyAuthorization),
    }),
  };

  fastify.register(httpProxy, {
    prefix: '/onboarding',
    upstream: API_BACKEND_URL,
    preHandler: async (req, reply) => {
      const session = req.getDecorator<ProxySession>('encryptedSession');
      const onboardingToken = session.get('onboarding_accessToken');
      if (!onboardingToken) return reply.unauthorized('Authentication required.');

      const useCrate = parseCrateSelector(req.headers['x-use-crate']);
      if (useCrate === undefined) return reply.badRequest('X-use-crate must be a boolean.');

      // The backend's managed-resource and category handlers always use an MCP.
      const path = (req.params as { '*'?: string })['*'] ?? '';
      if (useCrate && path !== 'managed' && !path.startsWith('c/')) {
        req.setDecorator(proxyAuthorization, onboardingToken);
        return;
      }

      const mcpToken = canUseMcpCredentials(session, req.headers) ? session.get('mcp_accessToken') : undefined;
      if (!mcpToken) return reply.unauthorized('Authentication required.');
      req.setDecorator(proxyAuthorization, `${onboardingToken},${mcpToken}`);
    },
    replyOptions,
  });

  if (GRAPHQL_BACKEND_URL) {
    const graphqlUrl = new URL(GRAPHQL_BACKEND_URL);

    fastify.register(httpProxy, {
      prefix: '/graphql',
      upstream: graphqlUrl.origin,
      rewritePrefix: graphqlUrl.pathname,
      preHandler: async (req, reply) => {
        const token = req.getDecorator<ProxySession>('encryptedSession').get('onboarding_accessToken');
        if (!token) return reply.unauthorized('Authentication required.');
        req.setDecorator(proxyAuthorization, `Bearer ${token}`);
      },
      replyOptions,
    });
  }

  if (HEADLAMP_UPSTREAM_URL) {
    const renderKubeconfig = (template: string, token: string | undefined) => {
      if (!token) return template;
      const raw = Buffer.from(template, 'base64').toString('utf8');
      const patched = raw.replace(
        /((?:^|\n)\s*token:\s*)bff-managed(\s|$)/m,
        (_match, prefix, suffix) => `${prefix}${token}${suffix}`,
      );
      return patched === raw ? template : Buffer.from(patched).toString('base64');
    };

    const rewriteHeadlampRequestHeaders: RewriteRequestHeaders = (req, headers) => {
      const session = req.getDecorator<ProxySession>('encryptedSession');
      const canUseCredentials = canUseMcpCredentials(session);
      const token = canUseCredentials ? session.get('mcp_accessToken') : undefined;
      const template = canUseCredentials ? session.get('headlamp_kubeconfigTemplate') : undefined;
      const userInfo = session.get('onboarding_userInfo');
      const base = stripBrowserHeaders(headers);
      // Headlamp identity comes from the BFF session, never from browser headers.
      delete base.authorization;
      delete base.kubeconfig;
      delete base['x-headlamp-user-id'];
      if (token) base.authorization = `Bearer ${token}`;
      if (template) base.kubeconfig = renderKubeconfig(template, token);
      if (userInfo?.email) base['x-headlamp-user-id'] = userInfo.email;
      return base;
    };

    // The installed proxy types omit this documented WebSocket rewrite callback.
    const wsClientOptions: NonNullable<FastifyHttpProxyOptions['wsClientOptions']> & {
      rewriteRequestHeaders: (
        headers: IncomingHttpHeaders,
        request: Parameters<RewriteRequestHeaders>[0],
      ) => ReturnType<RewriteRequestHeaders>;
    } = {
      rewriteRequestHeaders: (headers: IncomingHttpHeaders, request: Parameters<RewriteRequestHeaders>[0]) =>
        rewriteHeadlampRequestHeaders(request, headers),
    };

    const validateCsrfOrigin = fastify.getDecorator<onRequestHookHandler>('validateCsrfOrigin');

    fastify.register(async (child) => {
      child.addHook('onRequest', (req, reply, done) => {
        if (req.headers.upgrade !== undefined || !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
          return validateCsrfOrigin.call(child, req, reply, done);
        }
        done();
      });

      child.addHook('onSend', async (_req, reply, payload) => {
        reply.removeHeader('x-frame-options');
        reply.removeHeader('cross-origin-opener-policy');
        reply.removeHeader('cross-origin-resource-policy');
        reply.removeHeader('cross-origin-embedder-policy');
        return payload;
      });

      child.post<{ Body: { kubeconfig?: unknown } }>('/headlamp-kubeconfig', async (req, reply) => {
        const { kubeconfig } = req.body;
        if (!kubeconfig || typeof kubeconfig !== 'string') {
          return reply.badRequest('Missing kubeconfig');
        }
        const registration = await req.getDecorator<ProxySession>('encryptedSession').mutate((session) => {
          const token = canUseMcpCredentials(session) ? session.get('mcp_accessToken') : undefined;
          const mcpToken = typeof token === 'string' ? token : undefined;
          if (!mcpToken && MOCK_AUTH !== 'true') return undefined;
          const userInfo = session.get('onboarding_userInfo') as { email?: string } | undefined;
          session.set('headlamp_kubeconfigTemplate', kubeconfig);
          session.delete('headlamp_kubeconfig');
          return { kubeconfig: renderKubeconfig(kubeconfig, mcpToken), email: userInfo?.email };
        });
        if (!registration) return reply.unauthorized('Authentication required.');
        // Register with Headlamp server-to-server using the current MCP token.
        // X-HEADLAMP-USER-ID scopes the cluster registration to this user.
        const parseHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
        if (registration.email) parseHeaders['x-headlamp-user-id'] = registration.email;
        try {
          const parseRes = await fetch(`${HEADLAMP_UPSTREAM_URL}/api/headlamp/parseKubeConfig`, {
            method: 'POST',
            headers: parseHeaders,
            body: JSON.stringify({ kubeconfigs: [registration.kubeconfig] }),
          });
          if (!parseRes.ok) {
            return reply.internalServerError(`Headlamp parseKubeConfig failed: ${parseRes.status}`);
          }
        } catch (err) {
          return reply.internalServerError(`Headlamp parseKubeConfig request failed: ${err}`);
        }
        return reply.send({ ok: true });
      });

      child.register(httpProxy, {
        prefix: '/headlamp',
        upstream: HEADLAMP_UPSTREAM_URL,
        rewritePrefix: '/api/headlamp',
        websocket: true,
        wsClientOptions,
        replyOptions: {
          rewriteRequestHeaders: rewriteHeadlampRequestHeaders,
          rewriteHeaders: (headers) => {
            const out = { ...headers };
            delete out['x-frame-options'];
            delete out['content-security-policy'];
            delete out['cross-origin-opener-policy'];
            delete out['cross-origin-resource-policy'];
            delete out['cross-origin-embedder-policy'];
            // Prevent browsers from caching Headlamp assets so that redeployments
            // (e.g. new build hash, kiosk-plugin ConfigMap changes) take effect on next reload.
            if (out['content-type']?.includes('javascript') || out['content-type']?.includes('text/html')) {
              out['cache-control'] = 'no-store';
              delete out['last-modified'];
              delete out['etag'];
            }
            return out;
          },
        },
      });
    });
  }
}

export default fp(proxyPlugin);
