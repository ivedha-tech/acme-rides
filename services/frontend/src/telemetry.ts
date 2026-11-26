import { BatchSpanProcessor, WebTracerProvider } from '@opentelemetry/sdk-trace-web';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { FetchInstrumentation } from '@opentelemetry/instrumentation-fetch';
import { registerInstrumentations } from '@opentelemetry/instrumentation';
import { resourceFromAttributes } from '@opentelemetry/resources';

type EnvLike = Partial<Record<string, string | undefined>>;

/**
 * Browser tracing through OpenTelemetry. It starts only when VITE_OTEL_EXPORTER_OTLP_ENDPOINT
 * is set at build time, so local runs and tests send nothing. The endpoint is inlined into the
 * public bundle, so it must be a public collector URL and never hold a credential. The collector
 * has to allow this app's origin (CORS).
 */
export function startTelemetry(env: EnvLike): boolean {
  const endpoint = env.VITE_OTEL_EXPORTER_OTLP_ENDPOINT?.trim();
  if (!endpoint) return false;

  const provider = new WebTracerProvider({
    resource: resourceFromAttributes({
      'service.name': env.VITE_OTEL_SERVICE_NAME?.trim() || 'acme-rides-frontend',
    }),
    spanProcessors: [new BatchSpanProcessor(new OTLPTraceExporter({ url: endpoint }))],
  });
  provider.register();
  registerInstrumentations({ instrumentations: [new FetchInstrumentation()] });
  return true;
}
