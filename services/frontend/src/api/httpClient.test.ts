import { describe, expect, it } from 'vitest';
import { findPlace } from '../lib/places';
import { createHttpApi } from './httpClient';
import type { FareEstimate } from './types';

const pickup = findPlace('ferry-building')!;
const dropoff = findPlace('sfo')!;
const fare: FareEstimate = { currency: 'USD', amount: 49, distanceKm: 25.3, durationMin: 54, surgeMultiplier: 1 };

function setup(respond: () => Response) {
  const bodies: unknown[] = [];
  const fetchImpl: typeof fetch = async (_url, init) => {
    bodies.push(JSON.parse(String(init?.body)));
    return respond();
  };
  return { api: createHttpApi('http://api.test', fetchImpl), bodies };
}

describe('HTTP ride API', () => {
  it('[PROMO-CODE-1] sends the promo code with estimate and request', async () => {
    const discounted = { ...fare, amount: 44.1, promoCode: 'WELCOME10', discount: 4.9 };
    const { api, bodies } = setup(() => Response.json(discounted));
    expect(await api.estimateFare({ pickup, dropoff, promoCode: 'WELCOME10' })).toEqual(discounted);
    await api.requestRide({ pickup, dropoff, promoCode: 'WELCOME10' });
    expect(bodies).toEqual([
      { pickup, dropoff, promoCode: 'WELCOME10' },
      { pickup, dropoff, promoCode: 'WELCOME10' },
    ]);
  });

  it('[PROMO-CODE-2] surfaces the backend message when a code is rejected', async () => {
    const { api } = setup(() => Response.json({ message: 'Promo code SPRING25 has expired' }, { status: 422 }));
    await expect(api.estimateFare({ pickup, dropoff, promoCode: 'SPRING25' })).rejects.toMatchObject({
      status: 422,
      message: 'Promo code SPRING25 has expired',
    });
  });

  it('[PROMO-CODE-3] sends only pickup and drop-off when there is no promo code', async () => {
    const { api, bodies } = setup(() => Response.json(fare));
    await api.estimateFare({ pickup, dropoff });
    expect(bodies).toEqual([{ pickup, dropoff }]);
  });
});
