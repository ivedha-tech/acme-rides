import { applyPromo, estimateFare, PROMO_CODES } from '../lib/fare';
import { ApiError } from './errors';
import type { Driver, FareEstimate, RideApi, RideRequest, Trip, TripStatus } from './types';

export interface MockOptions {
  /** How long each trip stage lasts. */
  stepMs?: number;
  /** Simulated network latency. */
  latencyMs?: number;
  surgeMultiplier?: number;
  /** Injectable clock for tests. */
  now?: () => number;
}

const STAGES: readonly TripStatus[] = [
  'requested',
  'driver_assigned',
  'arriving',
  'in_progress',
  'completed',
];

const DRIVER: Driver = { name: 'Maria S.', vehicle: 'Toyota Prius, silver', plate: '8KLM294' };

interface Stored {
  trip: Omit<Trip, 'status' | 'driver' | 'etaMin'>;
  createdAt: number;
  cancelledAt?: number;
}

/** In-memory stand-in for the backend: a trip advances one stage every `stepMs`. */
export function createMockApi(opts: MockOptions = {}): RideApi {
  const { stepMs = 5000, latencyMs = 200, surgeMultiplier = 1, now = Date.now } = opts;
  const trips = new Map<string, Stored>();
  let counter = 0;

  const delay = <T>(value: () => T): Promise<T> =>
    new Promise((resolve, reject) => {
      const run = () => {
        try {
          resolve(value());
        } catch (e) {
          reject(e);
        }
      };
      if (latencyMs > 0) setTimeout(run, latencyMs);
      else run();
    });

  const stageIndex = (s: Stored) =>
    Math.min(STAGES.length - 1, Math.floor((now() - s.createdAt) / stepMs));

  function snapshot(s: Stored): Trip {
    if (s.cancelledAt !== undefined) return { ...s.trip, status: 'cancelled' };
    const idx = stageIndex(s);
    const status = STAGES[idx];
    const trip: Trip = { ...s.trip, status };
    if (idx >= 1) trip.driver = DRIVER;
    if (status === 'driver_assigned') trip.etaMin = 4;
    if (status === 'arriving') trip.etaMin = 1;
    return trip;
  }

  function get(id: string): Stored {
    const s = trips.get(id);
    if (!s) throw new ApiError(`Trip ${id} not found`, 404);
    return s;
  }

  /** Same rules as the backend: codes are case-insensitive, and unknown or expired ones are refused. */
  function fareFor(req: RideRequest): FareEstimate {
    const fare = estimateFare(req.pickup, req.dropoff, surgeMultiplier);
    if (req.promoCode === undefined) return fare;
    const code = req.promoCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{3,20}$/.test(code)) {
      throw new ApiError('promoCode must be 3 to 20 letters or digits', 422);
    }
    const promo = PROMO_CODES.find((p) => p.code === code);
    if (!promo) throw new ApiError(`Promo code ${code} is not valid`, 422);
    if (now() > Date.parse(promo.expiresAt)) throw new ApiError(`Promo code ${code} has expired`, 422);
    return applyPromo(fare, promo.code, promo.percentOff);
  }

  return {
    estimateFare: (req) => delay(() => fareFor(req)),

    requestRide: (req) =>
      delay(() => {
        if (req.pickup.id === req.dropoff.id) {
          throw new ApiError('Pickup and drop-off must differ', 422);
        }
        const fare = fareFor(req);
        const id = `trip-${++counter}`;
        const stored: Stored = {
          trip: { id, pickup: req.pickup, dropoff: req.dropoff, fare },
          createdAt: now(),
        };
        trips.set(id, stored);
        return snapshot(stored);
      }),

    getTrip: (id) => delay(() => snapshot(get(id))),

    cancelTrip: (id) =>
      delay(() => {
        const s = get(id);
        const current = snapshot(s).status;
        if (current === 'in_progress' || current === 'completed') {
          throw new ApiError('A trip that has started can no longer be cancelled', 409);
        }
        s.cancelledAt ??= now();
        return snapshot(s);
      }),
  };
}
