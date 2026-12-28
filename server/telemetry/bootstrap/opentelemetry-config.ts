import { readFileSync } from 'node:fs';
import * as opentelemetry from '@opentelemetry/api';
import { resourceFromAttributes, emptyResource, defaultResource, type Resource } from '@opentelemetry/resources';
import { ATTR_SERVICE_NAME, ATTR_SERVICE_VERSION } from '@opentelemetry/semantic-conventions';
import { NodeTracerProvider } from '@opentelemetry/sdk-trace-node';
import { registerInstrumentations } from '@opentelemetry/instrumentation';
import { BatchSpanProcessor, type SpanExporter } from '@opentelemetry/sdk-trace-base';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-proto';
import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-proto';
import { MeterProvider, PeriodicExportingMetricReader, AggregationTemporality } from '@opentelemetry/sdk-metrics';
import { FastifyInstrumentation } from '@opentelemetry/instrumentation-fastify';
import { UndiciInstrumentation } from '@opentelemetry/instrumentation-undici';
import { diag, DiagConsoleLogger, DiagLogLevel } from '@opentelemetry/api';
import { sanitizedUndiciUrl, sanitizeOtelSpan } from '../auth-secrets.js';

interface OpenTelemetryConfig {
  endpoint: string;
  token: string;
  serviceName?: string;
  serviceVersion?: string;
  environment?: string;
  debug?: boolean;
}

let tracerProvider: NodeTracerProvider | null = null;
let meterProvider: MeterProvider | null = null;

/**
 * Extract hostname from Dynatrace endpoint to avoid instrumenting OTLP exports
 * This prevents infinite recursion where export requests create new spans
 */
function getDynatraceHostname(endpoint: string): string {
  try {
    return new URL(endpoint).hostname;
  } catch {
    return '';
  }
}

/**
 * Load Dynatrace metadata from OneAgent enrichment files
 * This ensures proper topology correlation in Dynatrace
 */
function loadDynatraceMetadata(): Resource {
  let dtMetadata = emptyResource();

  const metadataFiles = [
    'dt_metadata_e617c525669e072eebe3d0f08212e8f2.json',
    '/var/lib/dynatrace/enrichment/dt_metadata.json',
    '/var/lib/dynatrace/enrichment/dt_host_metadata.json',
  ];

  for (const filePath of metadataFiles) {
    try {
      let actualPath = filePath;

      if (!filePath.startsWith('/var')) {
        actualPath = readFileSync(filePath, 'utf-8').trim();
      }

      const metadata = JSON.parse(readFileSync(actualPath, 'utf-8'));
      dtMetadata = dtMetadata.merge(resourceFromAttributes(metadata));
      console.log(`[OpenTelemetry] Loaded Dynatrace metadata from: ${actualPath}`);
      break;
    } catch (error) {}
  }

  return dtMetadata;
}

export function initializeOpenTelemetry(config: OpenTelemetryConfig): boolean {
  if (!config.endpoint || !config.token) {
    console.log('[OpenTelemetry] OTLP endpoint or token not provided. Skipping initialization.');
    return false;
  }

  if (config.debug) {
    diag.setLogger(new DiagConsoleLogger(), DiagLogLevel.DEBUG);
  }

  // ===== GENERAL SETUP =====

  // Extract Dynatrace hostname to exclude from instrumentation
  const dynatraceHostname = getDynatraceHostname(config.endpoint);

  registerInstrumentations({
    instrumentations: [
      new FastifyInstrumentation(),
      new UndiciInstrumentation({
        startSpanHook: sanitizedUndiciUrl,
        ignoreRequestHook: (request) => {
          // Ignore OTLP export requests to avoid recursion
          const url = request.origin || '';
          return !!(dynatraceHostname && url.includes(dynatraceHostname));
        },
      }),
    ],
  });

  // Load Dynatrace metadata for topology correlation
  const dtMetadata = loadDynatraceMetadata();

  // Create resource with service information and Dynatrace metadata
  const resource = defaultResource()
    .merge(
      resourceFromAttributes({
        [ATTR_SERVICE_NAME]: config.serviceName || 'ui-frontend-bff',
        [ATTR_SERVICE_VERSION]: config.serviceVersion || '1.0.0',
        'deployment.environment': config.environment || 'production',
      }),
    )
    .merge(dtMetadata);

  // ===== TRACING SETUP =====

  const traceExporter = new OTLPTraceExporter({
    url: `${config.endpoint}/v1/traces`,
    headers: {
      Authorization: `Api-Token ${config.token}`,
    },
  });

  const sanitizedExporter: SpanExporter = {
    export: (spans, callback) => traceExporter.export(spans.map(sanitizeOtelSpan), callback),
    forceFlush: () => traceExporter.forceFlush(),
    shutdown: () => traceExporter.shutdown(),
  };
  const spanProcessor = new BatchSpanProcessor(sanitizedExporter);

  tracerProvider = new NodeTracerProvider({
    resource: resource,
    spanProcessors: [spanProcessor],
  });

  tracerProvider.register();

  console.log('[OpenTelemetry] Trace provider initialized and registered.');

  // ===== METRIC SETUP =====

  const metricExporter = new OTLPMetricExporter({
    url: `${config.endpoint}/v1/metrics`,
    headers: {
      Authorization: `Api-Token ${config.token}`,
    },
    temporalityPreference: AggregationTemporality.DELTA,
  });

  const metricReader = new PeriodicExportingMetricReader({
    exporter: metricExporter,
    exportIntervalMillis: 60000, // Export every 60 seconds
  });

  meterProvider = new MeterProvider({
    resource: resource,
    readers: [metricReader],
  });

  // Set this MeterProvider to be global to the app being instrumented
  opentelemetry.metrics.setGlobalMeterProvider(meterProvider);

  console.log('[OpenTelemetry] Meter provider initialized and registered.');

  // Handle graceful shutdown
  process.on('SIGTERM', async () => {
    try {
      await tracerProvider?.shutdown();
      await meterProvider?.shutdown();
    } catch (error) {
      console.error('[OpenTelemetry] Error shutting down SDK:', error);
    }
  });

  return true;
}
