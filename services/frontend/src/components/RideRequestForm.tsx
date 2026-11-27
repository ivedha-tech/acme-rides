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
  const [promoInput, setPromoInput] = useState('');
  /** The code the fare is estimated with; set by Apply, not by every keystroke. */
  const [promoCode, setPromoCode] = useState<string | undefined>(undefined);
  const [fare, setFare] = useState<FareEstimate | null>(null);
  const [estimating, setEstimating] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pickup = findPlace(pickupId);
  const dropoff = findPlace(dropoffId);
  const sameSpot = pickup !== undefined && pickup.id === dropoff?.id;

  // Re-estimate whenever both ends are chosen or the promo code changes; ignore results of superseded requests.
  useEffect(() => {
    setFare(null);
    setError(null);
    if (!pickup || !dropoff || sameSpot) return;
    let active = true;
    setEstimating(true);
    api
      .estimateFare({ pickup, dropoff, promoCode })
      .then((f) => active && setFare(f))
      .catch((e) => active && setError(messageOf(e)))
      .finally(() => active && setEstimating(false));
    return () => {
      active = false;
      setEstimating(false);
    };
  }, [api, pickup, dropoff, sameSpot, promoCode]);

  const enteredCode = promoInput.trim().toUpperCase();

  function changePromoInput(value: string) {
    setPromoInput(value);
    // Emptying the field removes an applied (or rejected) code.
    if (value.trim() === '') setPromoCode(undefined);
  }

  function applyPromo() {
    setPromoCode(enteredCode === '' ? undefined : enteredCode);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!pickup || !dropoff || !fare) return;
    setRequesting(true);
    setError(null);
    try {
      onRequested(await api.requestRide({ pickup, dropoff, promoCode }));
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

      <label htmlFor="promo">Promo code</label>
      <div className="promo">
        <input
          id="promo"
          type="text"
          autoComplete="off"
          autoCapitalize="characters"
          maxLength={20}
          placeholder="Optional"
          value={promoInput}
          onChange={(e) => changePromoInput(e.target.value)}
          onKeyDown={(e) => {
            // Enter applies the code instead of requesting the ride without it.
            if (e.key === 'Enter') {
              e.preventDefault();
              applyPromo();
            }
          }}
        />
        <button
          type="button"
          className="secondary"
          onClick={applyPromo}
          disabled={enteredCode === '' || enteredCode === promoCode}
        >
          Apply
        </button>
      </div>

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
