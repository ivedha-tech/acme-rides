import { useEffect, useState, type FormEvent } from 'react';
import { messageOf } from '../api/errors';
import type { FareEstimate, RideApi, Trip } from '../api/types';
import { PLACES, findPlace } from '../lib/places';
import { FareSummary } from './FareSummary';

interface Props {
  api: RideApi;
  onRequested: (trip: Trip) => void;
}

export function RideRequestForm({ api, onRequested }: Props) {
  const [pickupId, setPickupId] = useState('');
  const [dropoffId, setDropoffId] = useState('');
  const [fare, setFare] = useState<FareEstimate | null>(null);
  const [estimating, setEstimating] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pickup = findPlace(pickupId);
  const dropoff = findPlace(dropoffId);
  const sameSpot = pickup !== undefined && pickup.id === dropoff?.id;

  // Re-estimate whenever both ends are chosen; ignore results of superseded requests.
  useEffect(() => {
    setFare(null);
    setError(null);
    if (!pickup || !dropoff || sameSpot) return;
    let active = true;
    setEstimating(true);
    api
      .estimateFare({ pickup, dropoff })
      .then((f) => active && setFare(f))
      .catch((e) => active && setError(messageOf(e)))
      .finally(() => active && setEstimating(false));
    return () => {
      active = false;
      setEstimating(false);
    };
  }, [api, pickup, dropoff, sameSpot]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!pickup || !dropoff || !fare) return;
    setRequesting(true);
    setError(null);
    try {
      onRequested(await api.requestRide({ pickup, dropoff }));
    } catch (err) {
      setError(messageOf(err));
      setRequesting(false);
    }
  }

  return (
    <form className="card" onSubmit={submit}>
      <h2>Where to?</h2>

      <label htmlFor="pickup">Pickup</label>
      <select id="pickup" value={pickupId} onChange={(e) => setPickupId(e.target.value)}>
        <option value="">Choose a pickup point</option>
        {PLACES.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>

      <label htmlFor="dropoff">Drop-off</label>
      <select id="dropoff" value={dropoffId} onChange={(e) => setDropoffId(e.target.value)}>
        <option value="">Choose a destination</option>
        {PLACES.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>

      <div aria-live="polite" className="status-line">
        {sameSpot && <p className="error">Pickup and drop-off can’t be the same place.</p>}
        {estimating && <p className="muted">Calculating your fare…</p>}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
      </div>

      {fare && <FareSummary fare={fare} />}

      <button type="submit" disabled={!fare || requesting}>
        {requesting ? 'Requesting…' : 'Request ride'}
      </button>
    </form>
  );
}
