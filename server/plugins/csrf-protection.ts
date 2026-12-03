import type { FastifyInstance, onRequestHookHandler } from 'fastify';
import fp from 'fastify-plugin';

const isLocalDev = process.argv.includes('--local-dev');

function getHttpOrigin(value: unknown): string | undefined {
  const url = typeof value === 'string' ? URL.parse(value) : null;
  if (url?.protocol === 'https:' || url?.protocol === 'http:') {
    return url.origin;
  }
}

function getSerializedHttpOrigin(value: unknown): string | undefined {
  const origin = getHttpOrigin(value);
  return value === origin ? origin : undefined;
}

async function csrfProtection(fastify: FastifyInstance) {
  const { POST_LOGIN_REDIRECT, ALLOWED_CORS_ORIGINS } = fastify.getDecorator<{
    POST_LOGIN_REDIRECT: string;
    ALLOWED_CORS_ORIGINS?: string;
  }>('config');
  const allowedOrigins = new Set<string>();

  if (POST_LOGIN_REDIRECT) {
    const origin = getHttpOrigin(POST_LOGIN_REDIRECT);
    if (origin) {
      allowedOrigins.add(origin);
    } else {
      fastify.log.warn('POST_LOGIN_REDIRECT is not a valid HTTP(S) URL, skipping for CSRF allowlist');
    }
  }

  for (const [index, raw] of (ALLOWED_CORS_ORIGINS ?? '').split(',').entries()) {
    const entry = raw.trim();
    if (!entry) continue;
    const origin = getSerializedHttpOrigin(entry);
    if (origin) {
      allowedOrigins.add(origin);
    } else {
      fastify.log.warn(
        { position: index + 1 },
        'Skipping ALLOWED_CORS_ORIGINS entry: expected a serialized HTTP(S) origin',
      );
    }
  }

  if (!isLocalDev && allowedOrigins.size === 0) {
    throw new Error(
      'CSRF protection: allowedOrigins is empty — protected auth POST requests would be blocked. ' +
        'Set POST_LOGIN_REDIRECT to an HTTP(S) URL or ALLOWED_CORS_ORIGINS to a list of HTTP(S) origins.',
    );
  }

  if (isLocalDev) {
    fastify.log.info('CSRF origin validation disabled in local development mode');
  } else {
    fastify.log.info({ allowedOrigins: [...allowedOrigins] }, 'CSRF origin validation enabled');
  }

  fastify.decorate<onRequestHookHandler>('validateCsrfOrigin', (request, reply, done) => {
    if (isLocalDev) return done();

    const { origin, referer } = request.headers;
    // A present but invalid Origin must not fall back to a trusted Referer.
    const source = origin === undefined ? getHttpOrigin(referer) : getSerializedHttpOrigin(origin);
    if (source && allowedOrigins.has(source)) return done();

    let reason = 'missing_source';
    if (source) {
      reason = 'origin_not_allowed';
    } else if (origin !== undefined) {
      reason = 'invalid_origin';
    } else if (referer !== undefined) {
      reason = 'invalid_referer';
    }

    request.log.warn({ reason, origin: source }, 'CSRF origin validation failed');
    return reply.code(403).send({ error: 'CSRF origin validation failed' });
  });
}

export default fp(csrfProtection);
