import type { DriverProfile, Place, PromoCode } from '../domain/types';

/** Pickup and drop-off points known to the service (no geocoding in the first version). */
export const PLACES: readonly Place[] = [
  { id: 'ferry-building', name: 'Ferry Building', lat: 37.7956, lng: -122.3935 },
  { id: 'oracle-park', name: 'Oracle Park', lat: 37.7786, lng: -122.3893 },
  { id: 'fishermans-wharf', name: 'Fisherman’s Wharf', lat: 37.808, lng: -122.4177 },
  { id: 'dolores-park', name: 'Mission Dolores Park', lat: 37.7596, lng: -122.4269 },
  { id: 'golden-gate-park', name: 'Golden Gate Park', lat: 37.7694, lng: -122.4862 },
  { id: 'sfo', name: 'San Francisco Airport (SFO)', lat: 37.6213, lng: -122.379 },
];

export function findPlace(id: string): Place | undefined {
  return PLACES.find((p) => p.id === id);
}

/** Sample drivers; the first is the one riders meet in the frontend's demo data. */
export const DRIVERS: readonly DriverProfile[] = [
  { id: 'drv-1', name: 'Maria S.', vehicle: 'Toyota Prius, silver', plate: '8KLM294' },
  { id: 'drv-2', name: 'James O.', vehicle: 'Honda Accord, black', plate: '7TRH118' },
  { id: 'drv-3', name: 'Priya N.', vehicle: 'Tesla Model 3, white', plate: '9CVB550' },
  { id: 'drv-4', name: 'Luis G.', vehicle: 'Hyundai Ioniq, blue', plate: '6WQE731' },
];

/** Promo codes riders can use; SPRING25 is kept as an example of an expired code. */
export const PROMO_CODES: readonly PromoCode[] = [
  { code: 'WELCOME10', percentOff: 10, expiresAt: '2099-12-31T23:59:59Z' },
  { code: 'RIDE20', percentOff: 20, expiresAt: '2099-12-31T23:59:59Z' },
  { code: 'SPRING25', percentOff: 25, expiresAt: '2025-06-30T23:59:59Z' },
];
