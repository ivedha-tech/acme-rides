/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the rides API. Defaults to the same-origin path "/api". */
  readonly VITE_API_BASE_URL?: string;
  /** "true" runs against the in-browser mock API instead of the network. */
  readonly VITE_USE_MOCK?: string;
  /** How often the trip tracker polls, in milliseconds. */
  readonly VITE_POLL_INTERVAL_MS?: string;
  /** Public OTLP/HTTP traces endpoint. Tracing is off when unset. */
  readonly VITE_OTEL_EXPORTER_OTLP_ENDPOINT?: string;
  /** Service name reported to the collector. Defaults to acme-rides-frontend. */
  readonly VITE_OTEL_SERVICE_NAME?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
