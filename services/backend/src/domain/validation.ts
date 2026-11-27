import { findPlace } from '../data/sample';
import { unprocessable } from './errors';
import type { Place, RideRequest } from './types';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * A place is `{id, name, lat, lng}`. Missing fields are filled in from the
 * catalogue when `id` names a known place, so `{ "id": "sfo" }` is enough.
 */
export function parsePlace(value: unknown, field: string): Place {
  if (!isRecord(value)) throw unprocessable(`${field} is required`);
  const { id } = value;
  if (typeof id !== 'string' || id.trim() === '') throw unprocessable(`${field}.id is required`);

  const known = findPlace(id);
  const name = value.name ?? known?.name;
  const lat = value.lat ?? known?.lat;
  const lng = value.lng ?? known?.lng;

  if (typeof name !== 'string' || name.trim() === '') {
    throw unprocessable(`${field}.name is required`);
  }
  if (typeof lat !== 'number' || !Number.isFinite(lat) || lat < -90 || lat > 90) {
    throw unprocessable(`${field}.lat must be a number between -90 and 90`);
  }
  if (typeof lng !== 'number' || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw unprocessable(`${field}.lng must be a number between -180 and 180`);
  }
  return { id, name, lat, lng };
}

const PROMO_CODE_FORMAT = /^[A-Z0-9]{3,20}$/;

/** Promo codes are case-insensitive: surrounding spaces are dropped and letters upper-cased. */
export function parsePromoCode(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  const code = typeof value === 'string' ? value.trim().toUpperCase() : '';
  if (!PROMO_CODE_FORMAT.test(code)) {
    throw unprocessable('promoCode must be 3 to 20 letters or digits');
  }
  return code;
}

export function parseRideRequest(body: unknown): RideRequest {
  if (!isRecord(body)) {
    throw unprocessable('Request body must be a JSON object with pickup and dropoff');
  }
  const req: RideRequest = {
    pickup: parsePlace(body.pickup, 'pickup'),
    dropoff: parsePlace(body.dropoff, 'dropoff'),
  };
  const promoCode = parsePromoCode(body.promoCode);
  if (promoCode !== undefined) req.promoCode = promoCode;
  return req;
}

export function parseAcceptRequest(body: unknown): { driverId: string } {
  if (!isRecord(body) || typeof body.driverId !== 'string' || body.driverId.trim() === '') {
    throw unprocessable('driverId is required');
  }
  return { driverId: body.driverId };
}
