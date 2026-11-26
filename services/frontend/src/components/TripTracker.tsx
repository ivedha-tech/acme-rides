import type { RideApi, Trip, TripStatus } from '../api/types';
import { isTerminal } from '../api/types';
import { useTrip } from '../hooks/useTrip';
import { FareSummary } from './FareSummary';

interface Props {
  api: RideApi;
  initialTrip: Trip;
  pollIntervalMs: number;
  onDone: () => void;
}

const HEADLINES: Record<TripStatus, string> = {
  requested: 'Looking for a driver…',
  driver_assigned: 'Your driver is on the way',
  arriving: 'Your driver is arriving',
  in_progress: 'Enjoy your ride',
  completed: 'You’ve arrived',
  cancelled: 'Trip cancelled',
};

const STEPS: readonly { status: TripStatus; label: string }[] = [
  { status: 'requested', label: 'Requested' },
  { status: 'driver_assigned', label: 'Driver assigned' },
  { status: 'arriving', label: 'Arriving' },
  { status: 'in_progress', label: 'On trip' },
  { status: 'completed', label: 'Completed' },
];

export function TripTracker({ api, initialTrip, pollIntervalMs, onDone }: Props) {
  const { trip, error, cancelling, cancel } = useTrip(api, initialTrip, pollIntervalMs);
  const currentStep = STEPS.findIndex((s) => s.status === trip.status);
  const canCancel = trip.status === 'requested' || trip.status === 'driver_assigned' || trip.status === 'arriving';

  return (
    <section className="card" aria-labelledby="trip-heading">
      <h2 id="trip-heading" aria-live="polite">
        {HEADLINES[trip.status]}
      </h2>
      <p className="route">
        {trip.pickup.name} <span aria-hidden="true">→</span>
        <span className="sr-only"> to </span> {trip.dropoff.name}
      </p>

      {trip.status !== 'cancelled' && (
        <ol className="steps" aria-label="Trip progress">
          {STEPS.map((s, i) => (
            <li
              key={s.status}
              className={i <= currentStep ? 'done' : undefined}
              aria-current={i === currentStep ? 'step' : undefined}
            >
              {s.label}
            </li>
          ))}
        </ol>
      )}

      {trip.driver && trip.status !== 'cancelled' && (
        <p className="driver">
          <strong>{trip.driver.name}</strong> · {trip.driver.vehicle} · {trip.driver.plate}
          {trip.etaMin !== undefined && <span className="muted"> · {trip.etaMin} min away</span>}
        </p>
      )}

      <FareSummary fare={trip.fare} />

      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}

      {canCancel && (
        <button type="button" className="secondary" onClick={cancel} disabled={cancelling}>
          {cancelling ? 'Cancelling…' : 'Cancel ride'}
        </button>
      )}
      {isTerminal(trip.status) && (
        <button type="button" onClick={onDone}>
          Book another ride
        </button>
      )}
    </section>
  );
}
