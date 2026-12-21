import * as Sentry from '@sentry/node';
import { ApplicationError } from '../../errors.js';
import { sanitizeHttpBreadcrumb, sanitizeHttpStreamedSpan, sanitizeSentryEvent } from '../auth-secrets.js';

export function initSentry(): void {
  if (!process.env.BFF_SENTRY_DSN || process.env.BFF_SENTRY_DSN.trim() === '') {
    console.error('Error: Sentry DSN is not provided. Sentry will not be initialized.');
    return;
  }

  Sentry.init({
    dsn: process.env.BFF_SENTRY_DSN,
    environment: process.env.FRONTEND_SENTRY_ENVIRONMENT,
    // Supplying dataCollection changes Sentry 10.76's defaults; preserve its sendDefaultPii:false behavior.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      graphQL: { document: true, variables: true },
      genAI: { inputs: false, outputs: false },
      databaseQueryData: false,
      stackFrameVariables: true,
      frameContextLines: 7,
    },
    integrations(defaultIntegrations) {
      return [
        ...defaultIntegrations.filter((integration) => !['Fastify', 'Http'].includes(integration.name)),
        Sentry.httpIntegration({ maxRequestBodySize: 'none' }),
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
    beforeSend: sanitizeSentryEvent,
    beforeSendTransaction: sanitizeSentryEvent,
    beforeSendSpan: sanitizeHttpStreamedSpan,
  });
}
