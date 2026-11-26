import { tracing } from './tracing';
import { createApp } from './app';
import { loadConfig } from './config';
import { RideService } from './domain/rideService';

const log = (record: Record<string, unknown>): void => {
  process.stdout.write(`${JSON.stringify({ time: new Date().toISOString(), ...record })}\n`);
};

function main(): void {
  const config = loadConfig();
  const service = new RideService({
    stepMs: config.tripStepMs,
    surgeMultiplier: config.surgeMultiplier,
    autoAssign: config.autoAssignDriver,
    maxRides: config.maxRides,
  });
  const server = createApp(service, { corsAllowedOrigin: config.corsAllowedOrigin, log });

  server.listen(config.port, '0.0.0.0', () => {
    log({ level: 'info', msg: 'listening', port: config.port });
  });

  const shutdown = (signal: string): void => {
    log({ level: 'info', msg: 'shutting down', signal });
    server.close(() => {
      void (tracing ? tracing.shutdown() : Promise.resolve()).finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

try {
  main();
} catch (err) {
  process.stderr.write(`startup failed: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
}
