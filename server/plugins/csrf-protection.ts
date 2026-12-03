import fp from 'fastify-plugin';

const isLocalDev = process.argv.includes('--local-dev');

function getHttpOrigin(value: string): string {
  const url = new URL(value);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('Expected an HTTP(S) URL');
  }
  return url.origin;
}

// @ts-ignore
async function csrfProtection(fastify) {
  const { POST_LOGIN_REDIRECT, ALLOWED_CORS_ORIGINS } = fastify.config;

  const allowedOrigins = new Set<string>();

  if (POST_LOGIN_REDIRECT) {
    try {
      allowedOrigins.add(getHttpOrigin(POST_LOGIN_REDIRECT));
    } catch {
      fastify.log.warn('POST_LOGIN_REDIRECT is not a valid HTTP(S) URL, skipping for CSRF allowlist');
    }
  }

  if (ALLOWED_CORS_ORIGINS && ALLOWED_CORS_ORIGINS.trim()) {
    for (const raw of ALLOWED_CORS_ORIGINS.split(',')) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      try {
        allowedOrigins.add(getHttpOrigin(trimmed));
      } catch {
        fastify.log.warn(`ALLOWED_CORS_ORIGINS entry "${trimmed}" is not a valid HTTP(S) URL, skipping`);
      }
    }
  }

  if (!isLocalDev && allowedOrigins.size === 0) {
    throw new Error(
      'CSRF protection: allowedOrigins is empty — protected auth POST requests would be blocked. ' +
        `Ensure POST_LOGIN_REDIRECT or ALLOWED_CORS_ORIGINS provides at least one valid HTTP(S) URL. ` +
        `Received POST_LOGIN_REDIRECT=${JSON.stringify(POST_LOGIN_REDIRECT)}, ` +
        `ALLOWED_CORS_ORIGINS=${JSON.stringify(ALLOWED_CORS_ORIGINS)}.`,
    );
  }

  if (isLocalDev) {
    fastify.log.info('CSRF origin validation disabled in local development mode');
  } else {
    fastify.log.info({ allowedOrigins: [...allowedOrigins] }, 'CSRF origin validation enabled');
  }

  fastify.decorate('csrfPreHandler', csrfPreHandler.bind(null, allowedOrigins));
}

// @ts-ignore
function csrfPreHandler(allowedOrigins: Set<string>, request, reply, done) {
  if (isLocalDev) {
    return done();
  }

  const rawOrigin = request.headers['origin'];
  const rawReferer = request.headers['referer'];

  const origin = typeof rawOrigin === 'string' ? rawOrigin : undefined;
  const referer = typeof rawReferer === 'string' ? rawReferer : undefined;

  let source: string | undefined;
  // A present but invalid Origin must not fall back to a trusted Referer.
  if (rawOrigin !== undefined) {
    source = origin;
  } else if (referer) {
    try {
      source = getHttpOrigin(referer);
    } catch {
      // Leave malformed or non-HTTP(S) sources untrusted.
    }
  }

  if (!source || !allowedOrigins.has(source)) {
    request.log.warn({ origin, referer, source }, 'CSRF origin validation failed');
    return reply.code(403).send({ error: 'CSRF origin validation failed' });
  }

  done();
}

export default fp(csrfProtection);
