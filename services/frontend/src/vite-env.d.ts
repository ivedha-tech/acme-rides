/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the rides API. Defaults to the same-origin path "/api". */
  readonly VITE_API_BASE_URL?: string;
  /** "true" runs against the in-browser mock API instead of the network. */
  readonly VITE_USE_MOCK?: string;
  /** How often the trip tracker polls, in milliseconds. */
  readonly VITE_POLL_INTERVAL_MS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
