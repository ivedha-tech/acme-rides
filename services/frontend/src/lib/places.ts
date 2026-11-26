import type { Place } from '../api/types';

/** Pickup and drop-off points offered in the first version (no geocoding yet). */
export const PLACES: readonly Place[] = [
  { id: 'ferry-building', name: 'Ferry Building', lat: 37.7956, lng: -122.3935 },
  { id: 'oracle-park', name: 'Oracle Park', lat: 37.7786, lng: -122.3893 },
  { id: 'fishermans-wharf', name: "Fisherman’s Wharf", lat: 37.808, lng: -122.4177 },
  { id: 'dolores-park', name: 'Mission Dolores Park', lat: 37.7596, lng: -122.4269 },
  { id: 'golden-gate-park', name: 'Golden Gate Park', lat: 37.7694, lng: -122.4862 },
  { id: 'sfo', name: 'San Francisco Airport (SFO)', lat: 37.6213, lng: -122.379 },
];

export function findPlace(id: string): Place | undefined {
  return PLACES.find((p) => p.id === id);
}
