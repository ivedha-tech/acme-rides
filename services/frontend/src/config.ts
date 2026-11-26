export interface AppConfig {
  apiBaseUrl: string;
  useMock: boolean;
  pollIntervalMs: number;
}

type EnvLike = Partial<Record<string, string | undefined>>;

const DEFAULT_POLL_MS = 3000;

/**
 * Builds the app config from Vite env vars. These are resolved at build time
 * and are visible to anyone who loads the bundle, so they must not hold secrets.
 */
export function loadConfig(env: EnvLike): AppConfig {
  const poll = Number(env.VITE_POLL_INTERVAL_MS);
  return {
    apiBaseUrl: (env.VITE_API_BASE_URL?.trim() || '/api').replace(/\/+$/, ''),
    useMock: env.VITE_USE_MOCK === 'true',
    pollIntervalMs: Number.isFinite(poll) && poll >= 250 ? poll : DEFAULT_POLL_MS,
  };
}

export const config: AppConfig = loadConfig(import.meta.env);
