export interface Place {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

export interface FareEstimate {
  currency: string;
  /** Total fare in major units (e.g. dollars), already including surge. */
  amount: number;
  distanceKm: number;
  durationMin: number;
  surgeMultiplier: number;
}

export const TRIP_STATUSES = [
  'requested',
  'driver_assigned',
  'arriving',
  'in_progress',
  'completed',
  'cancelled',
] as const;

export type TripStatus = (typeof TRIP_STATUSES)[number];

export function isTripStatus(value: string): value is TripStatus {
  return (TRIP_STATUSES as readonly string[]).includes(value);
}

export function isTerminal(status: TripStatus): boolean {
  return status === 'completed' || status === 'cancelled';
}

/** A driver as stored by the service. */
export interface DriverProfile {
  id: string;
  name: string;
  vehicle: string;
  plate: string;
}

/** The part of a driver that riders see on a trip. */
export interface TripDriver {
  name: string;
  vehicle: string;
  plate: string;
}

export interface Trip {
  id: string;
  pickup: Place;
  dropoff: Place;
  status: TripStatus;
  fare: FareEstimate;
  driver?: TripDriver;
  /** Minutes until the driver reaches the rider; present while a driver is on the way. */
  etaMin?: number;
}

export interface RideRequest {
  pickup: Place;
  dropoff: Place;
}
