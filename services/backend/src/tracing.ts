import { NodeSDK } from '@opentelemetry/sdk-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';

/**
 * OpenTelemetry tracing. It starts only when OTEL_EXPORTER_OTLP_ENDPOINT is set,
 * so local runs and tests send nothing. Import this module before anything that
 * loads `http`, so the instrumentation can wrap it.
 */
export function startTracing(env: NodeJS.ProcessEnv = process.env): NodeSDK | undefined {
  if (!env.OTEL_EXPORTER_OTLP_ENDPOINT) return undefined;
  const sdk = new NodeSDK({
    serviceName: env.OTEL_SERVICE_NAME ?? 'acme-rides-backend',
    traceExporter: new OTLPTraceExporter(),
    instrumentations: [new HttpInstrumentation()],
  });
  sdk.start();
  return sdk;
}

export const tracing = startTracing();
