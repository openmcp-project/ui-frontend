import fp from 'fastify-plugin';
import httpProxy, { type FastifyHttpProxyOptions } from '@fastify/http-proxy';
import type { FastifyInstance } from 'fastify';
import type { IncomingHttpHeaders } from 'node:http';

const BLOCKED_PATH_PATTERN = /:\/\/|%2e%2e/i;
const proxyAuthorization = Symbol('proxyAuthorization');

type SessionTokens = {
  get(key: 'onboarding_accessToken' | 'mcp_accessToken'): string | undefined;
};

function parseCrateSelector(value: string | string[] | undefined): boolean | undefined {
  if (value === undefined || value === '') return false;
  // ui-backend parses nonempty X-use-crate values with Go's strconv.ParseBool.
  if (typeof value === 'string') {
    if (['1', 't', 'T', 'true', 'TRUE', 'True'].includes(value)) return true;
    if (['0', 'f', 'F', 'false', 'FALSE', 'False'].includes(value)) return false;
  }
  return undefined;
}

function proxyPlugin(fastify: FastifyInstance) {
  const { API_BACKEND_URL, GRAPHQL_BACKEND_URL, HEADLAMP_UPSTREAM_URL } = fastify.getDecorator<{
    API_BACKEND_URL: string;
    GRAPHQL_BACKEND_URL: string;
    HEADLAMP_UPSTREAM_URL?: string;
  }>('config');

  fastify.decorateRequest(proxyAuthorization, '');
  fastify.addHook('onRequest', async (req, reply) => {
    const pathname = req.url.split('?')[0];
    if (BLOCKED_PATH_PATTERN.test(pathname)) {
      reply.code(400).send();
      return;
    }
  });

  // Leave compression to the BFF.
  const stripEncoding = (headers: IncomingHttpHeaders) => {
    const { 'accept-encoding': _, ...rest } = headers;
    return rest;
  };

  const replyOptions: FastifyHttpProxyOptions['replyOptions'] = {
    rewriteRequestHeaders: (req, headers) => ({
      ...stripEncoding(headers),
      authorization: req.getDecorator<string>(proxyAuthorization),
    }),
  };

  fastify.register(httpProxy, {
    prefix: '/onboarding',
    upstream: API_BACKEND_URL,
    preHandler: async (req, reply) => {
      const session = req.getDecorator<SessionTokens>('encryptedSession');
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

      const mcpToken = session.get('mcp_accessToken');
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
        const token = req.getDecorator<SessionTokens>('encryptedSession').get('onboarding_accessToken');
        if (!token) return reply.unauthorized('Authentication required.');
        req.setDecorator(proxyAuthorization, `Bearer ${token}`);
      },
      replyOptions,
    });
  }

  if (HEADLAMP_UPSTREAM_URL) {
    fastify.register(async (child: any) => {
      child.addHook('onSend', async (_req: any, reply: any, payload: any) => {
        reply.removeHeader('x-frame-options');
        reply.removeHeader('cross-origin-opener-policy');
        reply.removeHeader('cross-origin-resource-policy');
        reply.removeHeader('cross-origin-embedder-policy');
        return payload;
      });

      child.post('/headlamp-kubeconfig', async (req: any, reply: any) => {
        const { kubeconfig } = req.body as { kubeconfig?: string };
        if (!kubeconfig || typeof kubeconfig !== 'string') {
          return reply.badRequest('Missing kubeconfig');
        }
        const mcpToken = req.encryptedSession.get('mcp_accessToken');
        const userInfo = req.encryptedSession.get('onboarding_userInfo');
        let finalKubeconfig = kubeconfig;
        if (mcpToken) {
          try {
            const raw = Buffer.from(kubeconfig, 'base64').toString('utf8');
            const patched = raw.replace(/((?:^|\n)\s*token:\s*)bff-managed(\s|$)/m, (_m, pre, post) => `${pre}${mcpToken}${post}`);
            finalKubeconfig = Buffer.from(patched).toString('base64');
          } catch {
            fastify.log.warn('Failed to patch bff-managed token in kubeconfig');
          }
        }
        await req.encryptedSession.set('headlamp_kubeconfig', finalKubeconfig);
        // Register with headlamp server-to-server so the patched kubeconfig.
        // X-HEADLAMP-USER-ID scopes the cluster registration to this user.
        const parseHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
        if (userInfo?.email) parseHeaders['x-headlamp-user-id'] = userInfo.email;
        try {
          const parseRes = await fetch(`${HEADLAMP_UPSTREAM_URL}/api/headlamp/parseKubeConfig`, {
            method: 'POST',
            headers: parseHeaders,
            body: JSON.stringify({ kubeconfigs: [finalKubeconfig] }),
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
        replyOptions: {
          // @ts-ignore
          rewriteRequestHeaders: (req: any, headers: any) => {
            const token = req.encryptedSession.get('mcp_accessToken');
            const kubeconfig = req.encryptedSession.get('headlamp_kubeconfig');
            const userInfo = req.encryptedSession.get('onboarding_userInfo');
            const base = { ...stripEncoding(headers) };
            if (token) base.authorization = `Bearer ${token}`;
            if (kubeconfig) base['kubeconfig'] = kubeconfig;
            if (userInfo?.email) base['x-headlamp-user-id'] = userInfo.email;
            return base;
          },
          // @ts-ignore
          rewriteHeaders: (headers: Record<string, string>) => {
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
