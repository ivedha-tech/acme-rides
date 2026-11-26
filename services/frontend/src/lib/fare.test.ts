import { describe, expect, it } from 'vitest';
import { estimateFare, haversineKm, RATES } from './fare';
import { findPlace } from './places';

const place = (id: string) => {
  const p = findPlace(id);
  if (!p) throw new Error(`unknown place ${id}`);
  return p;
};

describe('haversineKm', () => {
  it('is zero for identical points and roughly right for Ferry Building to SFO', () => {
    const ferry = place('ferry-building');
    expect(haversineKm(ferry, ferry)).toBe(0);
    const km = haversineKm(ferry, place('sfo'));
    expect(km).toBeGreaterThan(18);
    expect(km).toBeLessThan(21);
  });
});

describe('estimateFare', () => {
  it('charges the minimum fare for a zero-length trip', () => {
    const ferry = place('ferry-building');
    const fare = estimateFare(ferry, ferry);
    expect(fare.amount).toBe(RATES.minimum);
    expect(fare.distanceKm).toBe(0);
    expect(fare.durationMin).toBe(1);
  });

  it('charges more for longer trips', () => {
    const ferry = place('ferry-building');
    const short = estimateFare(ferry, place('oracle-park'));
    const long = estimateFare(ferry, place('sfo'));
    expect(long.amount).toBeGreaterThan(short.amount);
    expect(long.durationMin).toBeGreaterThan(short.durationMin);
  });

  it('applies the surge multiplier to the total', () => {
    const a = place('ferry-building');
    const b = place('sfo');
    const normal = estimateFare(a, b);
    const surged = estimateFare(a, b, 2);
    expect(surged.surgeMultiplier).toBe(2);
    expect(surged.amount).toBeCloseTo(normal.amount * 2, 1);
  });
});
