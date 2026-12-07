import type { FareEstimate, Place, PromoCode } from './types';

/** Rate card for fare estimates. */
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

const round = (n: number, digits: number) => {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
};

export function haversineKm(a: Pick<Place, 'lat' | 'lng'>, b: Pick<Place, 'lat' | 'lng'>): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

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

/**
 * Takes a percentage off a fare that already includes surge. The discounted
 * fare never drops below the minimum fare (and never rises above the original).
 */
export function applyPromo(fare: FareEstimate, promo: PromoCode): FareEstimate {
  const floor = Math.min(fare.amount, RATES.minimum);
  const amount = round(Math.max(floor, fare.amount * (1 - promo.percentOff / 100)), 2);
  return { ...fare, amount, promoCode: promo.code, discount: round(fare.amount - amount, 2) };
}
