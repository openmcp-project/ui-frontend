/** @vitest-environment node */

import Fastify, { type FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import encryptedSession, { ENCRYPTION_KEY_COOKIE_NAME, SESSION_COOKIE_NAME } from '../encrypted-session.js';
import authUtils from '../plugins/auth-utils.js';
import csrfProtection from '../plugins/csrf-protection.js';
import rateLimit from '../plugins/rate-limit.js';
import sensible from '../plugins/sensible.js';
import authMcp from '../routes/auth-mcp.js';
import authOnboarding from '../routes/auth-onboarding.js';
import feedback from '../routes/feedback.js';
import serverTelemetryPlugin from '../telemetry/telemetry.js';

const apps: FastifyInstance[] = [];
const origin = 'https://console.example.com';
const proxyHeaders = { host: 'console.example.com', 'x-forwarded-proto': 'https' };

beforeEach(() => {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
    if (String(url).endsWith('/.well-known/openid-configuration')) {
      return Response.json({
        issuer: 'https://issuer.example.com',
        authorization_endpoint: 'https://issuer.example.com/authorize',
        token_endpoint: 'https://issuer.example.com/token',
      });
    }
    if (String(url) === 'https://issuer.example.com/token') {
      return Response.json({ access_token: 'access-token', refresh_token: 'refresh-token', expires_in: 3600 });
    }
    throw new Error(`Unexpected upstream request: ${String(url)}`);
  });
});

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
  vi.restoreAllMocks();
});

async function createApp(config = {}) {
  const app = Fastify({ logger: false, trustProxy: true });
  apps.push(app);
  app.decorate('config', {
    POST_LOGIN_REDIRECT: `${origin}/`,
    ALLOWED_CORS_ORIGINS: ' https://admin.example.com , , invalid-url ',
    OIDC_ISSUER: 'https://issuer.example.com',
    OIDC_CLIENT_ID: 'onboarding-client',
    OIDC_CLIENT_ID_MCP: 'mcp-client',
    OIDC_REDIRECT_URI: `${origin}/api/auth/onboarding/callback`,
    OIDC_SCOPES: 'openid email profile',
    COOKIE_SECRET: 'deadbeef'.repeat(8),
    SESSION_SECRET: 'test-session-secret-with-at-least-32-characters',
    API_BACKEND_URL: 'http://backend.example.com',
    ...config,
  });
  await app.register(serverTelemetryPlugin);
  await app.register(
    async (api) => {
      await api.register(encryptedSession);
      await api.register(authUtils);
      await api.register(csrfProtection);
      await api.register(rateLimit);
      await api.register(sensible);
      await api.register(authMcp);
      await api.register(authOnboarding);
      await api.register(feedback);
      api.get(
        '/onboarding/apis/core.open-control-plane.io/v2alpha1/namespaces/test-namespace/controlplanes/test-mcp',
        async () => ({
          spec: {
            iam: {
              oidc: {
                extraProviders: [
                  {
                    name: 'custom-idp',
                    issuer: 'https://issuer.example.com',
                    clientID: 'custom-client',
                    extraScopes: ['groups'],
                  },
                ],
              },
            },
          },
        }),
      );
    },
    { prefix: '/api' },
  );
  await app.ready();
  return app;
}

function cookieHeader(cookies: { name: string; value: string }[]): string {
  // Browsers keep the last Set-Cookie value when regeneration clears and reissues a cookie.
  const values = new Map(cookies.map(({ name, value }) => [name, value]));
  return Array.from(values, ([name, value]) => `${name}=${encodeURIComponent(value)}`).join('; ');
}

async function signIn(app: FastifyInstance, scope = 'onboarding', query = '') {
  const login = await app.inject({
    url: `/api/auth/${scope}/login?redirectTo=%2F&${query}`,
    headers: proxyHeaders,
  });
  expect(login.statusCode).toBe(302);
  const state = new URL(login.headers.location!).searchParams.get('state');
  const callback = await app.inject({
    url: `/api/auth/${scope}/callback?code=test-code&state=${state}&iss=https%3A%2F%2Fissuer.example.com&${query}`,
    headers: {
      ...proxyHeaders,
      cookie: cookieHeader(login.cookies),
    },
  });
  expect(callback.statusCode, callback.body).toBe(302);
  const cookie = cookieHeader(callback.cookies);
  const session = await app.inject({ url: `/api/auth/${scope}/me?${query}`, headers: { ...proxyHeaders, cookie } });
  expect(session.json().isAuthenticated).toBe(true);
  return cookie;
}

describe('CSRF protection on auth routes', () => {
  it.each([
    {},
    { origin: 'https://attacker.example.com' },
    { origin: `${origin}.attacker.example.com` },
    { origin: `${origin}:444` },
    { origin: 'null', referer: `${origin}/projects` },
    { origin: '', referer: `${origin}/projects` },
    { origin: 'invalid-origin', referer: `${origin}/projects` },
    { origin: `${origin}, https://attacker.example.com` },
    { referer: 'invalid-url' },
    { referer: 'https://attacker.example.com/projects' },
  ])('rejects untrusted source headers %j before changing the session', async (headers) => {
    const app = await createApp();
    const cookie = await signIn(app);
    vi.mocked(fetch).mockClear();

    for (const path of ['onboarding/refresh', 'mcp/refresh', 'logout']) {
      const response = await app.inject({
        method: 'POST',
        url: `/api/auth/${path}?version=v2`,
        headers: { ...proxyHeaders, cookie, ...headers },
      });
      expect(response.statusCode).toBe(403);
      expect(response.json()).toEqual({ error: 'CSRF origin validation failed' });
    }

    expect(fetch).not.toHaveBeenCalled();
    const session = await app.inject({ url: '/api/auth/onboarding/me', headers: { ...proxyHeaders, cookie } });
    expect(session.json().isAuthenticated).toBe(true);
  });

  it.each([
    ['onboarding', { origin }],
    ['onboarding', { origin: 'https://admin.example.com' }],
    ['onboarding', { referer: `${origin}/projects?view=list` }],
    ['mcp', { origin }],
    ['mcp', { origin: 'https://admin.example.com' }],
    ['mcp', { referer: `${origin}/projects?view=list` }],
  ] as const)('refreshes the %s session with trusted headers %j', async (scope, headers) => {
    const app = await createApp();
    const cookie = await signIn(app, scope);
    vi.mocked(fetch).mockClear();
    const response = await app.inject({
      method: 'POST',
      url: `/api/auth/${scope}/refresh?version=v2`,
      headers: { ...proxyHeaders, cookie, ...headers },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ success: true });
    expect(fetch).toHaveBeenCalledWith(
      'https://issuer.example.com/token',
      expect.objectContaining({ method: 'POST', body: expect.stringContaining('grant_type=refresh_token') }),
    );
  });

  it('preserves the complete logout and cookie cleanup with a trusted origin', async () => {
    const app = await createApp();
    const cookie = await signIn(app);
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: { ...proxyHeaders, cookie, origin },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ message: 'Logged out' });
    for (const name of [SESSION_COOKIE_NAME, ENCRYPTION_KEY_COOKIE_NAME]) {
      expect(response.cookies).toContainEqual(expect.objectContaining({ name, value: '', path: '/' }));
    }
    const session = await app.inject({ url: '/api/auth/onboarding/me', headers: { ...proxyHeaders, cookie } });
    expect(session.json().isAuthenticated).toBe(false);
  });

  it('refreshes MCP v2 sessions with the custom identity provider configuration', async () => {
    const app = await createApp();
    const query = 'namespace=test-namespace&mcp=test-mcp&idp=custom-idp&version=v2';
    const cookie = await signIn(app, 'mcp', query);
    vi.mocked(fetch).mockClear();
    const response = await app.inject({
      method: 'POST',
      url: `/api/auth/mcp/refresh?${query}`,
      headers: { ...proxyHeaders, cookie, origin },
    });
    expect(response.statusCode, response.body).toBe(200);
    expect(fetch).toHaveBeenCalledWith(
      'https://issuer.example.com/token',
      expect.objectContaining({ body: expect.stringContaining('client_id=custom-client') }),
    );
    expect(fetch).toHaveBeenCalledWith(
      'https://issuer.example.com/token',
      expect.objectContaining({ body: expect.stringContaining('scope=openid+email+profile+groups') }),
    );
  });

  it('keeps unrelated POST routes outside the auth CSRF check', async () => {
    const app = await createApp();
    const response = await app.inject({ method: 'POST', url: '/api/feedback', headers: proxyHeaders });
    expect(response.statusCode).toBe(401);
  });

  it('does not allow opaque origins from non-HTTP configuration URLs', async () => {
    const app = await createApp({ ALLOWED_CORS_ORIGINS: 'data:text/plain,untrusted' });
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: { ...proxyHeaders, origin: 'null' },
    });
    expect(response.statusCode).toBe(403);
  });

  it.each(['', 'invalid-url', 'data:text/plain,untrusted', 'file:///tmp/app', 'ftp://console.example.com'])(
    'fails startup when no HTTP origin can be configured: %s',
    async (redirect) => {
      const app = Fastify({ logger: false });
      apps.push(app);
      app.decorate('config', { POST_LOGIN_REDIRECT: redirect, ALLOWED_CORS_ORIGINS: '' });
      app.register(csrfProtection);
      await expect(app.ready()).rejects.toThrow('CSRF protection: allowedOrigins is empty');
    },
  );
});
