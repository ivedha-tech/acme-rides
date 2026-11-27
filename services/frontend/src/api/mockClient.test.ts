import { describe, expect, it } from 'vitest';
import { estimateFare } from '../lib/fare';
import { findPlace } from '../lib/places';
import { ApiError } from './errors';
import { createMockApi } from './mockClient';

const ferry = findPlace('ferry-building')!;
const sfo = findPlace('sfo')!;

function setup() {
  let t = 0;
  const api = createMockApi({ stepMs: 1000, latencyMs: 0, now: () => t });
  return { api, advance: (ms: number) => (t += ms) };
}

describe('mock ride API', () => {
  it('moves a trip through every stage as time passes', async () => {
    const { api, advance } = setup();
    const trip = await api.requestRide({ pickup: ferry, dropoff: sfo });
    expect(trip.status).toBe('requested');
    expect(trip.driver).toBeUndefined();

    advance(1000);
    const assigned = await api.getTrip(trip.id);
    expect(assigned.status).toBe('driver_assigned');
    expect(assigned.driver).toBeDefined();
    expect(assigned.etaMin).toBeGreaterThan(0);

    advance(1000);
    expect((await api.getTrip(trip.id)).status).toBe('arriving');
    advance(1000);
    expect((await api.getTrip(trip.id)).status).toBe('in_progress');
    advance(10_000);
    expect((await api.getTrip(trip.id)).status).toBe('completed');
  });

  it('lets a rider cancel before the trip starts, and the cancellation sticks', async () => {
    const { api, advance } = setup();
    const trip = await api.requestRide({ pickup: ferry, dropoff: sfo });
    expect((await api.cancelTrip(trip.id)).status).toBe('cancelled');
    advance(10_000);
    expect((await api.getTrip(trip.id)).status).toBe('cancelled');
  });

  it('refuses to cancel a trip in progress', async () => {
    const { api, advance } = setup();
    const trip = await api.requestRide({ pickup: ferry, dropoff: sfo });
    advance(3000);
    await expect(api.cancelTrip(trip.id)).rejects.toMatchObject({ status: 409 });
  });

  it('rejects identical pickup and drop-off, and unknown trips', async () => {
    const { api } = setup();
    await expect(api.requestRide({ pickup: ferry, dropoff: ferry })).rejects.toBeInstanceOf(ApiError);
    await expect(api.getTrip('nope')).rejects.toMatchObject({ status: 404 });
  });

  it('[PROMO-CODE-1] discounts the fare and records the code on estimate and request', async () => {
    const { api } = setup();
    const full = await api.estimateFare({ pickup: ferry, dropoff: sfo });
    const fare = await api.estimateFare({ pickup: ferry, dropoff: sfo, promoCode: 'ride20' });
    expect(fare.promoCode).toBe('RIDE20');
    expect(fare.amount).toBeCloseTo(full.amount * 0.8, 2);
    expect(fare.discount).toBeCloseTo(full.amount - fare.amount, 2);
    const trip = await api.requestRide({ pickup: ferry, dropoff: sfo, promoCode: 'ride20' });
    expect(trip.fare).toEqual(fare);
  });

  it('[PROMO-CODE-2] rejects unknown, malformed and expired codes with 422 and creates no trip', async () => {
    const api = createMockApi({ latencyMs: 0, now: () => Date.parse('2026-01-01T00:00:00Z') });
    for (const promoCode of ['NOPE99', 'not a code!', 'SPRING25']) {
      await expect(api.estimateFare({ pickup: ferry, dropoff: sfo, promoCode })).rejects.toMatchObject({ status: 422 });
      await expect(api.requestRide({ pickup: ferry, dropoff: sfo, promoCode })).rejects.toMatchObject({ status: 422 });
    }
    await expect(api.getTrip('trip-1')).rejects.toMatchObject({ status: 404 });
  });

  it('[PROMO-CODE-3] returns the plain fare when no promo code is given', async () => {
    const { api } = setup();
    const fare = await api.estimateFare({ pickup: ferry, dropoff: sfo });
    expect(fare).toEqual(estimateFare(ferry, sfo));
    expect(fare).not.toHaveProperty('promoCode');
    expect(fare).not.toHaveProperty('discount');
  });
});
