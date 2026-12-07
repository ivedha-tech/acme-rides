import type { FareEstimate, Place } from '../api/types';

/** Rate card used by the mock API. The real fare always comes from the backend. */
export const RATES = {
  currency: 'USD',
  base: 2.5,
  perKm: 1.2,
  perMinute: 0.3,
  minimum: 5,
  avgSpeedKmh: 28,
  /** Straight-line distance understates what the car drives. */
  roadFactor: 1.3,
} as const;

const EARTH_RADIUS_KM = 6371;

const toRad = (deg: number) => (deg * Math.PI) / 180;

export function haversineKm(a: Pick<Place, 'lat' | 'lng'>, b: Pick<Place, 'lat' | 'lng'>): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

const round = (n: number, digits: number) => {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
};

export function estimateFare(pickup: Place, dropoff: Place, surgeMultiplier = 1): FareEstimate {
  const roadKm = haversineKm(pickup, dropoff) * RATES.roadFactor;
  const durationMin = Math.max(1, Math.round((roadKm / RATES.avgSpeedKmh) * 60));
  const raw = RATES.base + RATES.perKm * roadKm + RATES.perMinute * durationMin;
  const amount = Math.max(RATES.minimum, raw) * surgeMultiplier;
  return {
    currency: RATES.currency,
    amount: round(amount, 2),
    distanceKm: round(roadKm, 1),
    durationMin,
    surgeMultiplier,
  };
}

export function formatMoney(amount: number, currency: string): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
}

/** Promo codes known to the mock API, mirroring the backend's sample data. */
export const PROMO_CODES: readonly { code: string; percentOff: number; expiresAt: string }[] = [
  { code: 'WELCOME10', percentOff: 10, expiresAt: '2099-12-31T23:59:59Z' },
  { code: 'RIDE20', percentOff: 20, expiresAt: '2099-12-31T23:59:59Z' },
  { code: 'SPRING25', percentOff: 25, expiresAt: '2025-06-30T23:59:59Z' },
];

/** Takes a percentage off a fare after surge; the fare never drops below the minimum fare. */
export function applyPromo(fare: FareEstimate, code: string, percentOff: number): FareEstimate {
  const floor = Math.min(fare.amount, RATES.minimum);
  const amount = round(Math.max(floor, fare.amount * (1 - percentOff / 100)), 2);
  return { ...fare, amount, promoCode: code, discount: round(fare.amount - amount, 2) };
}
