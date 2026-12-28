import type { Breadcrumb, Event, EventHint } from '@sentry/node';
import type { StreamedSpanJSON } from '@sentry/core';
import type { ReadableSpan } from '@opentelemetry/sdk-trace-base';
import type { FastifyServerOptions } from 'fastify';
import { AuthConfigurationError, AuthUpstreamError, ExpectedAuthError } from '../auth/errors.js';
import type { ApplicationError } from '../errors.js';

function withoutUrlQuery(value: string): string {
  return value.split(/[?#]/, 1)[0];
}

const transportErrorNames = new Set([
  'Error',
  'TypeError',
  'SyntaxError',
  'AggregateError',
  'AbortError',
  'TimeoutError',
  'ConnectTimeoutError',
  'HeadersTimeoutError',
  'HeadersOverflowError',
  'BodyTimeoutError',
  'RequestAbortedError',
  'SocketError',
  'HTTPParserError',
  'ResponseContentLengthMismatchError',
  'ResponseExceededMaxSizeError',
]);
const transportErrorCodes = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ECONNABORTED',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'ENOTFOUND',
  'EAI_AGAIN',
  'ETIMEDOUT',
  'EPIPE',
  'CERT_HAS_EXPIRED',
  'CERT_NOT_YET_VALID',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'SELF_SIGNED_CERT_IN_CHAIN',
  'UNABLE_TO_GET_ISSUER_CERT',
  'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'ERR_TLS_CERT_ALTNAME_INVALID',
  'ERR_SSL_WRONG_VERSION_NUMBER',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_HEADERS_TIMEOUT',
  'UND_ERR_HEADERS_OVERFLOW',
  'UND_ERR_BODY_TIMEOUT',
  'UND_ERR_ABORTED',
  'UND_ERR_SOCKET',
  'UND_ERR_RES_CONTENT_LENGTH_MISMATCH',
  'UND_ERR_RES_EXCEEDED_MAX_SIZE',
  'HPE_INVALID_CONSTANT',
  'HPE_INVALID_HEADER_TOKEN',
  'HPE_INVALID_CONTENT_LENGTH',
  'HPE_INVALID_CHUNK_SIZE',
  'HPE_UNEXPECTED_CONTENT_LENGTH',
  'HPE_HEADER_OVERFLOW',
]);

function safeTransportCauses(error: Error): Array<{ name?: string; code?: string }> {
  const summary: Array<{ name?: string; code?: string }> = [];
  let cause = error.cause;
  for (let depth = 0; depth < 3 && cause instanceof Error; depth++, cause = cause.cause) {
    const name = transportErrorNames.has(cause.name) ? cause.name : undefined;
    const rawCode = 'code' in cause ? cause.code : undefined;
    const code = typeof rawCode === 'string' && transportErrorCodes.has(rawCode) ? rawCode : undefined;
    if (name || code) summary.push({ ...(name && { name }), ...(code && { code }) });
  }
  return summary;
}

function withoutErrorCause(error: ApplicationError): Error {
  const safeError = new Error(error.message);
  // Pino derives err.type from the constructor rather than Error.name.
  Object.setPrototypeOf(safeError, Object.getPrototypeOf(error));
  safeError.name = error.name;
  safeError.stack = error.stack;
  return Object.assign(safeError, {
    code: error.code,
    statusCode: error.statusCode,
    causeSummary: safeTransportCauses(error),
  });
}

function isAuthError(error: unknown): error is ApplicationError {
  return (
    error instanceof AuthConfigurationError || error instanceof AuthUpstreamError || error instanceof ExpectedAuthError
  );
}

export const telemetryLoggerOptions: Exclude<FastifyServerOptions['logger'], boolean | undefined> = {
  serializers: {
    req(request) {
      return {
        method: request.method,
        url: withoutUrlQuery(request.url),
        host: request.host,
        remoteAddress: request.ip,
        remotePort: request.socket?.remotePort,
      };
    },
  },
  hooks: {
    logMethod(args, method) {
      const first = args[0];
      if (isAuthError(first)) {
        args[0] = withoutErrorCause(first);
      } else if (first && typeof first === 'object' && 'err' in first && isAuthError(first.err)) {
        args[0] = { ...first, err: withoutErrorCause(first.err) };
      }
      method.apply(this, args);
    },
  },
};

export function sanitizeHttpBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb {
  if (breadcrumb.type !== 'http' && breadcrumb.category !== 'http' && breadcrumb.category !== 'fetch') {
    return breadcrumb;
  }
  const data = breadcrumb.data ?? {};
  return {
    ...breadcrumb,
    data: {
      ...(typeof data.url === 'string' && { url: withoutUrlQuery(data.url) }),
      ...(typeof data['http.method'] === 'string' && { 'http.method': data['http.method'] }),
      ...(typeof data.method === 'string' && { method: data.method }),
      ...(typeof data.status_code === 'number' && { status_code: data.status_code }),
    },
  };
}

function sanitizeHttpAttributes<T extends Record<string, unknown>>(data: T): T {
  const attributes: Record<string, unknown> = data;
  for (const key of Object.keys(attributes)) {
    if (
      key === 'url.full' ||
      key === 'url.original' ||
      key === 'url.path' ||
      key === 'http.url' ||
      key === 'http.target'
    ) {
      const value = attributes[key];
      if (typeof value === 'string') attributes[key] = withoutUrlQuery(value);
    } else if (
      /^(?:url\.(?:query|fragment)|http\.(?:query|fragment|(?:request|response)\.(?:body|header)))(?:\.|$)/.test(key)
    ) {
      delete attributes[key];
    }
  }
  return data;
}

export function sanitizeHttpSpan<T extends { data: Record<string, unknown> }>(span: T): T {
  sanitizeHttpAttributes(span.data);
  return span;
}

export function sanitizeHttpStreamedSpan(span: StreamedSpanJSON): StreamedSpanJSON {
  sanitizeHttpAttributes(span.attributes as Record<string, unknown>);
  return span;
}

export function sanitizeOtelSpan(span: ReadableSpan): ReadableSpan {
  // Other processors may share this ended span; redact only the exporter's copy.
  return {
    name: span.name,
    kind: span.kind,
    spanContext: () => span.spanContext(),
    parentSpanContext: span.parentSpanContext,
    startTime: span.startTime,
    endTime: span.endTime,
    status: span.status,
    attributes: sanitizeHttpAttributes({ ...span.attributes }),
    links: span.links.map((link) => ({ ...link, attributes: sanitizeHttpAttributes({ ...link.attributes }) })),
    events: span.events.map((event) => ({ ...event, attributes: sanitizeHttpAttributes({ ...event.attributes }) })),
    duration: span.duration,
    ended: span.ended,
    resource: span.resource,
    instrumentationScope: span.instrumentationScope,
    droppedAttributesCount: span.droppedAttributesCount,
    droppedEventsCount: span.droppedEventsCount,
    droppedLinksCount: span.droppedLinksCount,
  };
}

export function sanitizeSentryEvent<T extends Event>(event: T, hint?: EventHint): T {
  if (event.request) {
    const { method, url } = event.request;
    event.request = { method, ...(url && { url: withoutUrlQuery(url) }) };
  }
  if (event.breadcrumbs) event.breadcrumbs = event.breadcrumbs.map(sanitizeHttpBreadcrumb);
  if (event.spans) event.spans = event.spans.map(sanitizeHttpSpan);

  const error = hint?.originalException;
  if (isAuthError(error) && event.exception?.values) {
    // Auth errors expose a safe outer message; nested transport/parser errors can contain response data.
    const outer = event.exception.values.at(-1);
    const stacktrace = outer?.stacktrace && {
      ...outer.stacktrace,
      frames: outer.stacktrace.frames?.map(({ vars: _variables, ...frame }) => frame),
    };
    const mechanism = outer?.mechanism && { type: outer.mechanism.type, handled: outer.mechanism.handled };
    event.exception.values = [{ type: error.name, value: error.message, stacktrace, mechanism }];
    event.extra = { ...event.extra, causeSummary: safeTransportCauses(error) };
  }
  return event;
}

export function sanitizedUndiciUrl(request: { origin: string; path: string }): Record<string, string> {
  const url = new URL(request.path, request.origin);
  url.search = '';
  url.hash = '';
  return { 'url.full': url.toString(), 'url.query': '' };
}
