import type { Event } from '@sentry/node';
import * as Sentry from '@sentry/node';
import { ApplicationError } from '../../errors.js';
import { sanitizeHttpBreadcrumb, sanitizeHttpSpan, sanitizeSentryEvent } from '../auth-secrets.js';

// Params fed to the SDK's `urlQueryParams.deny` list.
const SENSITIVE_QUERY_PARAMS = ['code', 'state', 'token', 'apiKey'];

// Substring terms for the manual scrubbers. Match by substring so `token` also
// catches `id_token`/`access_token`/`authToken` and `state` catches
// `session_state`, which the exact-match `urlQueryParams` deny-list would miss.
const SENSITIVE_QUERY_PARAM_SNIPPETS = ['code', 'state', 'token', 'key', 'auth'];

function isSensitiveQueryParam(param: string): boolean {
  const lower = param.toLowerCase();
  return SENSITIVE_QUERY_PARAM_SNIPPETS.some((snippet) => lower.includes(snippet));
}

function removeSensitiveQueryParams(params: URLSearchParams): boolean {
  let changed = false;
  for (const param of [...params.keys()]) {
    if (isSensitiveQueryParam(param)) {
      params.delete(param);
      changed = true;
    }
  }
  return changed;
}

function stripSensitiveParams(urlString: string): string {
  try {
    const url = new URL(urlString);
    return removeSensitiveQueryParams(url.searchParams) ? url.toString() : urlString;
  } catch (e) {
    console.error(e);
    return urlString;
  }
}

function stripSensitiveQueryString(queryString: string): string {
  const params = new URLSearchParams(queryString);
  if (!removeSensitiveQueryParams(params)) {
    return queryString;
  }
  return params.toString();
}

function sanitizeEventRequest(request: NonNullable<Event['request']>): NonNullable<Event['request']> {
  const result: NonNullable<Event['request']> = {};
  if (request.method) result.method = request.method;
  if (request.url) result.url = stripSensitiveParams(request.url);
  if (typeof request.query_string === 'string') {
    const qs = stripSensitiveQueryString(request.query_string);
    if (qs) result.query_string = qs;
  }
  // Skip request.data — may contain kubeconfig or other secrets
  if (request.cookies && typeof request.cookies === 'object') {
    result.cookies = Object.fromEntries(Object.keys(request.cookies).map((k) => [k, '']));
  }
  if (request.headers && typeof request.headers === 'object') {
    result.headers = Object.fromEntries(Object.keys(request.headers).map((k) => [k, '']));
  }
  return result;
}

export function initSentry(): void {
  if (!process.env.BFF_SENTRY_DSN || process.env.BFF_SENTRY_DSN.trim() === '') {
    console.error('Error: Sentry DSN is not provided. Sentry will not be initialized.');
    return;
  }

  Sentry.init({
    dsn: process.env.BFF_SENTRY_DSN,
    environment: process.env.FRONTEND_SENTRY_ENVIRONMENT,
    dataCollection: {
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: { deny: SENSITIVE_QUERY_PARAMS },
      graphQL: { document: false, variables: false },
      genAI: { inputs: false, outputs: false },
      databaseQueryData: false,
      queues: false,
      stackFrameVariables: false,
      frameContextLines: 0,
    },
    integrations(defaultIntegrations) {
      return [
        ...defaultIntegrations.filter((integration) => integration.name !== 'Fastify'),
        Sentry.fastifyIntegration({
          shouldHandleError(error, _request, reply) {
            if (error instanceof ApplicationError) {
              // Application errors are handled explicitly by the HTTP error
              // boundary so their safe context can be included exactly once.
              return false;
            }
            return reply.statusCode >= 500 || reply.statusCode <= 299;
          },
        }),
      ];
    },
    beforeBreadcrumb: sanitizeHttpBreadcrumb,
    beforeSend(event, hint) {
      const originalRequest = event.request ? { ...event.request } : undefined;
      const sanitized = sanitizeSentryEvent(event, hint);
      if (originalRequest) sanitized.request = sanitizeEventRequest(originalRequest);
      return sanitized;
    },
    beforeSendTransaction: sanitizeSentryEvent,
    beforeSendSpan(span) {
      // StreamedSpanJSON (Sentry v11) stores attributes under `attributes`, not `data`.
      // Delegate mutation to sanitizeHttpSpan by adapting the shape in place.
      sanitizeHttpSpan({ data: span.attributes as Record<string, unknown> });
      return span;
    },
  });
}
