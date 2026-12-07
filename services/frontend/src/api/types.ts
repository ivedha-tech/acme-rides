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
  /** The promo code applied to `amount`; absent when none was used. */
  promoCode?: string;
  /** What the promo code took off the fare, in major units; present with `promoCode`. */
  discount?: number;
}

export type TripStatus =
  | 'requested'
  | 'driver_assigned'
  | 'arriving'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export interface Driver {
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
  driver?: Driver;
  /** Minutes until the driver reaches the rider; present while a driver is on the way. */
  etaMin?: number;
}

export interface RideRequest {
  pickup: Place;
  dropoff: Place;
  /** Promo code the rider entered, if any. */
  promoCode?: string;
}

/** What the UI needs from the backend. Implemented by the HTTP and mock clients. */
export interface RideApi {
  estimateFare(req: RideRequest): Promise<FareEstimate>;
  requestRide(req: RideRequest): Promise<Trip>;
  getTrip(id: string): Promise<Trip>;
  cancelTrip(id: string): Promise<Trip>;
}

export function isTerminal(status: TripStatus): boolean {
  return status === 'completed' || status === 'cancelled';
}
