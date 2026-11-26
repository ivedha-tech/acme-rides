import { useCallback, useEffect, useState } from 'react';
import { messageOf } from '../api/errors';
import { isTerminal, type RideApi, type Trip } from '../api/types';

/** Keeps a trip fresh by polling until it reaches a terminal status. */
export function useTrip(api: RideApi, initial: Trip, pollIntervalMs: number) {
  const [trip, setTrip] = useState<Trip>(initial);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const done = isTerminal(trip.status);

  useEffect(() => {
    if (done) return;
    let active = true;
    const timer = setInterval(async () => {
      try {
        const next = await api.getTrip(initial.id);
        if (active) {
          setTrip(next);
          setError(null);
        }
      } catch (e) {
        if (active) setError(messageOf(e));
      }
    }, pollIntervalMs);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [api, initial.id, pollIntervalMs, done]);

  const cancel = useCallback(async () => {
    setCancelling(true);
    try {
      setTrip(await api.cancelTrip(initial.id));
      setError(null);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setCancelling(false);
    }
  }, [api, initial.id]);

  return { trip, error, cancelling, cancel };
}
