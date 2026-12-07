import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app';
import { RideService } from '../src/domain/rideService';

let server: ReturnType<typeof createApp>;
let base: string;

before(async () => {
  const service = new RideService({
    stepMs: 60_000,
    surgeMultiplier: 1,
    autoAssign: false,
    maxRides: 100,
  });
  server = createApp(service);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

async function call(method: string, path: string, body?: unknown) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, json: (await res.json()) as any };
}

const route = { pickup: { id: 'ferry-building' }, dropoff: { id: 'sfo' } };

describe('HTTP API', () => {
  it('serves /healthz', async () => {
    const { status, json } = await call('GET', '/healthz');
    assert.equal(status, 200);
    assert.deepEqual(json, { status: 'ok', service: 'backend' });
  });

  it('estimates a fare', async () => {
    const { status, json } = await call('POST', '/rides/estimate', route);
    assert.equal(status, 200);
    assert.equal(json.currency, 'USD');
    assert.ok(json.amount > 0);
  });

  it('requests, accepts, fetches and cancels a ride', async () => {
    const created = await call('POST', '/rides', route);
    assert.equal(created.status, 201);
    assert.equal(created.json.status, 'requested');
    const id = created.json.id as string;

    const open = await call('GET', '/rides?status=requested');
    assert.ok(open.json.some((t: { id: string }) => t.id === id));

    const accepted = await call('POST', `/rides/${id}/accept`, { driverId: 'drv-1' });
    assert.equal(accepted.status, 200);
    assert.equal(accepted.json.status, 'driver_assigned');

    const fetched = await call('GET', `/rides/${id}`);
    assert.equal(fetched.json.driver.plate, '8KLM294');

    const cancelled = await call('POST', `/rides/${id}/cancel`);
    assert.equal(cancelled.json.status, 'cancelled');
  });

  it('returns JSON errors for bad requests', async () => {
    assert.equal((await call('GET', '/rides/trip-nope')).status, 404);
    assert.equal((await call('GET', '/nope')).status, 404);
    assert.equal((await call('DELETE', '/rides')).status, 405);
    const invalid = await call('POST', '/rides', { pickup: { id: 'sfo' }, dropoff: { id: 'sfo' } });
    assert.equal(invalid.status, 422);
    assert.equal(typeof invalid.json.message, 'string');

    const malformed = await fetch(`${base}/rides`, { method: 'POST', body: '{oops' });
    assert.equal(malformed.status, 400);
  });

  it('[PROMO-CODE-1] returns a discounted fare with the applied code on estimate and request', async () => {
    const full = await call('POST', '/rides/estimate', route);
    const estimate = await call('POST', '/rides/estimate', { ...route, promoCode: 'welcome10' });
    assert.equal(estimate.status, 200);
    assert.equal(estimate.json.promoCode, 'WELCOME10');
    assert.ok(estimate.json.amount < full.json.amount);
    assert.ok(Math.abs(full.json.amount - estimate.json.amount - estimate.json.discount) < 0.005);

    const created = await call('POST', '/rides', { ...route, promoCode: 'welcome10' });
    assert.equal(created.status, 201);
    assert.deepEqual(created.json.fare, estimate.json);
    const fetched = await call('GET', `/rides/${created.json.id}`);
    assert.deepEqual(fetched.json.fare, estimate.json);
  });

  it('[PROMO-CODE-2] rejects unknown, malformed and expired codes with 422 and creates no ride', async () => {
    const before = (await call('GET', '/rides')).json.length;
    for (const promoCode of ['NOPE99', 'not a code!', '', 42, 'SPRING25']) {
      for (const path of ['/rides/estimate', '/rides']) {
        const res = await call('POST', path, { ...route, promoCode });
        assert.equal(res.status, 422, `${path} ${JSON.stringify(promoCode)}`);
        assert.match(res.json.message, /promo/i);
      }
    }
    assert.match((await call('POST', '/rides', { ...route, promoCode: 'SPRING25' })).json.message, /expired/);
    assert.equal((await call('GET', '/rides')).json.length, before);
  });

  it('[PROMO-CODE-3] returns the same fare as before when no promoCode is sent', async () => {
    const estimate = await call('POST', '/rides/estimate', route);
    assert.equal(estimate.status, 200);
    assert.deepEqual(Object.keys(estimate.json).sort(), [
      'amount',
      'currency',
      'distanceKm',
      'durationMin',
      'surgeMultiplier',
    ]);
    const created = await call('POST', '/rides', route);
    assert.equal(created.status, 201);
    assert.deepEqual(created.json.fare, estimate.json);
  });
});
