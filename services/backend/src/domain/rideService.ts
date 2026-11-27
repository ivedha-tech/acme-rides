import { randomUUID } from 'node:crypto';
import { DRIVERS, PLACES, PROMO_CODES } from '../data/sample';
import { conflict, notFound, unprocessable } from './errors';
import { applyPromo, estimateFare } from './fare';
import {
  isTerminal,
  isTripStatus,
  type DriverProfile,
  type FareEstimate,
  type Place,
  type PromoCode,
  type RideRequest,
  type Trip,
  type TripStatus,
} from './types';

export interface RideServiceOptions {
  /** How long each trip stage lasts. */
  stepMs: number;
  surgeMultiplier: number;
  /** When true a sample driver accepts an open ride after `stepMs`. */
  autoAssign: boolean;
  /** Oldest rides are dropped beyond this many, so memory stays bounded. */
  maxRides: number;
  drivers?: readonly DriverProfile[];
  promoCodes?: readonly PromoCode[];
  /** Injectable clock for tests. */
  now?: () => number;
}

interface RideRecord {
  id: string;
  pickup: Place;
  dropoff: Place;
  fare: FareEstimate;
  createdAt: number;
  driverId?: string;
  assignedAt?: number;
  cancelledAt?: number;
}

/** Stages a trip moves through once a driver has accepted it, one per `stepMs`. */
const DRIVER_STAGES = ['driver_assigned', 'arriving', 'in_progress', 'completed'] as const;

const ETA_MIN: Partial<Record<TripStatus, number>> = { driver_assigned: 4, arriving: 1 };

/**
 * In-memory rides. A ride is `requested` until a driver accepts it (explicitly,
 * or automatically when `autoAssign` is on); from then on its status follows
 * the clock, unless the rider cancels first.
 */
export class RideService {
  private readonly rides = new Map<string, RideRecord>();
  private readonly drivers: readonly DriverProfile[];
  private readonly promoCodes: readonly PromoCode[];
  private readonly now: () => number;

  constructor(private readonly options: RideServiceOptions) {
    this.drivers = options.drivers ?? DRIVERS;
    this.promoCodes = options.promoCodes ?? PROMO_CODES;
    this.now = options.now ?? Date.now;
  }

  places(): readonly Place[] {
    return PLACES;
  }

  listDrivers(): readonly DriverProfile[] {
    return this.drivers;
  }

  /** The fare for a ride; a promo code is applied after surge. */
  estimate(req: RideRequest): FareEstimate {
    const fare = estimateFare(req.pickup, req.dropoff, this.options.surgeMultiplier);
    if (req.promoCode === undefined) return fare;
    return applyPromo(fare, this.findPromo(req.promoCode));
  }

  request(req: RideRequest): Trip {
    if (req.pickup.id === req.dropoff.id) {
      throw unprocessable('Pickup and drop-off must differ');
    }
    const record: RideRecord = {
      id: `trip-${randomUUID().slice(0, 8)}`,
      pickup: req.pickup,
      dropoff: req.dropoff,
      fare: this.estimate(req),
      createdAt: this.now(),
    };
    this.rides.set(record.id, record);
    while (this.rides.size > this.options.maxRides) {
      const oldest = this.rides.keys().next().value as string;
      this.rides.delete(oldest);
    }
    return this.toTrip(record);
  }

  get(id: string): Trip {
    return this.toTrip(this.find(id));
  }

  /** Rides newest first, optionally only those in one status (drivers look for `requested`). */
  list(status?: string): Trip[] {
    if (status !== undefined && !isTripStatus(status)) {
      throw unprocessable(`status must be one of: requested, driver_assigned, arriving, in_progress, completed, cancelled`);
    }
    const trips = [...this.rides.values()].reverse().map((r) => this.toTrip(r));
    return status === undefined ? trips : trips.filter((t) => t.status === status);
  }

  cancel(id: string): Trip {
    const record = this.find(id);
    const status = this.statusOf(record);
    if (status === 'cancelled') return this.toTrip(record);
    if (status === 'in_progress' || status === 'completed') {
      throw conflict('A trip that has started can no longer be cancelled');
    }
    record.cancelledAt = this.now();
    return this.toTrip(record);
  }

  /** A driver takes an open ride. */
  accept(id: string, driverId: string): Trip {
    const record = this.find(id);
    // Resolve first so an automatic assignment that is already due is honoured.
    this.autoAssign(record);
    const driver = this.drivers.find((d) => d.id === driverId);
    if (!driver) throw notFound(`Driver ${driverId} not found`);
    if (this.statusOf(record) !== 'requested') {
      throw conflict('This ride is no longer open');
    }
    if (this.busyDriverIds().has(driver.id)) {
      throw conflict('Driver is already on another trip');
    }
    record.driverId = driver.id;
    record.assignedAt = this.now();
    return this.toTrip(record);
  }

  private findPromo(code: string): PromoCode {
    const promo = this.promoCodes.find((p) => p.code === code);
    if (!promo) throw unprocessable(`Promo code ${code} is not valid`);
    if (this.now() > Date.parse(promo.expiresAt)) {
      throw unprocessable(`Promo code ${code} has expired`);
    }
    return promo;
  }

  private find(id: string): RideRecord {
    const record = this.rides.get(id);
    if (!record) throw notFound(`Trip ${id} not found`);
    return record;
  }

  private statusOf(r: RideRecord): TripStatus {
    if (r.cancelledAt !== undefined) return 'cancelled';
    if (r.assignedAt === undefined) return 'requested';
    const steps = Math.floor((this.now() - r.assignedAt) / this.options.stepMs);
    return DRIVER_STAGES[Math.min(Math.max(steps, 0), DRIVER_STAGES.length - 1)];
  }

  private busyDriverIds(): Set<string> {
    const busy = new Set<string>();
    for (const r of this.rides.values()) {
      if (r.driverId !== undefined && !isTerminal(this.statusOf(r))) busy.add(r.driverId);
    }
    return busy;
  }

  /** Hands a waiting ride to a free sample driver once it has waited `stepMs`. */
  private autoAssign(r: RideRecord): void {
    if (!this.options.autoAssign) return;
    if (r.assignedAt !== undefined || r.cancelledAt !== undefined) return;
    if (this.now() - r.createdAt < this.options.stepMs) return;
    const busy = this.busyDriverIds();
    const free = this.drivers.find((d) => !busy.has(d.id));
    if (!free) return;
    r.driverId = free.id;
    r.assignedAt = this.now();
  }

  private toTrip(r: RideRecord): Trip {
    this.autoAssign(r);
    const status = this.statusOf(r);
    const trip: Trip = {
      id: r.id,
      pickup: r.pickup,
      dropoff: r.dropoff,
      status,
      fare: r.fare,
    };
    if (status !== 'cancelled' && r.driverId !== undefined) {
      const driver = this.drivers.find((d) => d.id === r.driverId);
      if (driver) trip.driver = { name: driver.name, vehicle: driver.vehicle, plate: driver.plate };
    }
    const eta = ETA_MIN[status];
    if (eta !== undefined) trip.etaMin = eta;
    return trip;
  }
}
