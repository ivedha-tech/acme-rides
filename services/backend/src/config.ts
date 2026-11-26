export interface Config {
  port: number;
  surgeMultiplier: number;
  tripStepMs: number;
  autoAssignDriver: boolean;
  /** Origin allowed by CORS; undefined means no CORS headers are sent. */
  corsAllowedOrigin?: string;
  maxRides: number;
}

type Env = Partial<Record<string, string | undefined>>;

function numberFrom(env: Env, name: string, fallback: number, min: number, max: number): number {
  const raw = env[name]?.trim();
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new Error(`${name} must be a number between ${min} and ${max}, got "${raw}"`);
  }
  return value;
}

function booleanFrom(env: Env, name: string, fallback: boolean): boolean {
  const raw = env[name]?.trim().toLowerCase();
  if (raw === undefined || raw === '') return fallback;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  throw new Error(`${name} must be "true" or "false", got "${raw}"`);
}

/** Reads configuration from environment variables; invalid values fail fast at startup. */
export function loadConfig(env: Env = process.env): Config {
  const port = numberFrom(env, 'PORT', 8080, 0, 65535);
  if (!Number.isInteger(port)) throw new Error(`PORT must be an integer, got "${env.PORT}"`);
  const maxRides = numberFrom(env, 'MAX_RIDES', 1000, 1, 100_000);
  if (!Number.isInteger(maxRides)) throw new Error(`MAX_RIDES must be an integer, got "${env.MAX_RIDES}"`);

  return {
    port,
    surgeMultiplier: numberFrom(env, 'SURGE_MULTIPLIER', 1, 1, 10),
    tripStepMs: numberFrom(env, 'TRIP_STEP_MS', 5000, 1, 3_600_000),
    autoAssignDriver: booleanFrom(env, 'AUTO_ASSIGN_DRIVER', true),
    corsAllowedOrigin: env.CORS_ALLOWED_ORIGIN?.trim() || undefined,
    maxRides,
  };
}
