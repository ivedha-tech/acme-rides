import { ApiError } from './errors';
import type { FareEstimate, RideApi, RideRequest, Trip } from './types';

/**
 * HTTP client for the rides API. Expected contract (JSON, relative to baseUrl):
 *   POST /rides/estimate   {pickup, dropoff, promoCode?}  -> FareEstimate
 *   POST /rides            {pickup, dropoff, promoCode?}  -> Trip
 *   GET  /rides/:id                           -> Trip
 *   POST /rides/:id/cancel                    -> Trip
 */
export function createHttpApi(baseUrl: string, fetchImpl: typeof fetch = (...a) => fetch(...a)): RideApi {
  async function call<T>(path: string, init?: RequestInit): Promise<T> {
    let res: Response;
    try {
      res = await fetchImpl(`${baseUrl}${path}`, {
        ...init,
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...init?.headers },
      });
    } catch {
      throw new ApiError('Cannot reach the rides service. Check your connection.', 0);
    }
    if (!res.ok) {
      let detail = '';
      try {
        const body = (await res.json()) as { message?: unknown };
        if (typeof body.message === 'string') detail = body.message;
      } catch {
        /* non-JSON error body */
      }
      throw new ApiError(detail || `Request failed (${res.status})`, res.status);
    }
    return (await res.json()) as T;
  }

  const body = (req: RideRequest) => JSON.stringify({ pickup: req.pickup, dropoff: req.dropoff, promoCode: req.promoCode });

  return {
    estimateFare: (req) => call<FareEstimate>('/rides/estimate', { method: 'POST', body: body(req) }),
    requestRide: (req) => call<Trip>('/rides', { method: 'POST', body: body(req) }),
    getTrip: (id) => call<Trip>(`/rides/${encodeURIComponent(id)}`),
    cancelTrip: (id) => call<Trip>(`/rides/${encodeURIComponent(id)}/cancel`, { method: 'POST' }),
  };
}
