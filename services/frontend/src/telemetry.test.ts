import { describe, expect, it } from 'vitest';
import { startTelemetry } from './telemetry';

describe('startTelemetry', () => {
  it('stays off when no endpoint is configured', () => {
    expect(startTelemetry({})).toBe(false);
    expect(startTelemetry({ VITE_OTEL_EXPORTER_OTLP_ENDPOINT: '   ' })).toBe(false);
  });
});
