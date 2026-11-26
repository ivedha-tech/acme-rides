import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { loadConfig } from '../src/config';
import { estimateFare, haversineKm } from '../src/domain/fare';
import { RideService } from '../src/domain/rideService';
import { parseRideRequest } from '../src/domain/validation';

const ferry = { id: 'ferry-building', name: 'Ferry Building', lat: 37.7956, lng: -122.3935 };
const sfo = { id: 'sfo', name: 'San Francisco Airport (SFO)', lat: 37.6213, lng: -122.379 };

function makeService(overrides: { autoAssign?: boolean; surgeMultiplier?: number } = {}) {
  let t = 1_000_000;
  const service = new RideService({
    stepMs: 1000,
    surgeMultiplier: overrides.surgeMultiplier ?? 1,
    autoAssign: overrides.autoAssign ?? true,
    maxRides: 3,
    now: () => t,
  });
  return { service, advance: (ms: number) => void (t += ms) };
}

describe('fare estimates', () => {
  it('computes distance, duration and amount from the rate card', () => {
    assert.ok(haversineKm(ferry, ferry) < 1e-9);
    const fare = estimateFare(ferry, sfo);
    assert.equal(fare.currency, 'USD');
    assert.ok(fare.distanceKm > 20 && fare.distanceKm < 30, `distance ${fare.distanceKm}`);
    assert.ok(fare.durationMin > 1);
    assert.ok(fare.amount > 5);
    assert.equal(fare.surgeMultiplier, 1);
  });

  it('applies surge and the minimum fare', () => {
    const base = estimateFare(ferry, sfo);
    const surged = estimateFare(ferry, sfo, 2);
    assert.equal(surged.surgeMultiplier, 2);
    assert.ok(Math.abs(surged.amount - base.amount * 2) <= 0.011);
    const tiny = estimateFare(ferry, { ...ferry, id: 'next-door', lat: ferry.lat + 0.0001 });
    assert.equal(tiny.amount, 5);
  });
});

describe('ride lifecycle', () => {
  it('moves a ride through every stage once a driver is auto-assigned', () => {
    const { service, advance } = makeService();
    const trip = service.request({ pickup: ferry, dropoff: sfo });
    assert.equal(trip.status, 'requested');
    assert.equal(trip.driver, undefined);

    advance(1000);
    const assigned = service.get(trip.id);
    assert.equal(assigned.status, 'driver_assigned');
    assert.equal(assigned.etaMin, 4);
    assert.ok(assigned.driver?.name);

    advance(1000);
    assert.equal(service.get(trip.id).status, 'arriving');
    advance(1000);
    assert.equal(service.get(trip.id).status, 'in_progress');
    advance(1000);
    const done = service.get(trip.id);
    assert.equal(done.status, 'completed');
    assert.equal(done.etaMin, undefined);
  });

  it('lets a driver accept an open ride and rejects a second accept', () => {
    const { service } = makeService({ autoAssign: false });
    const trip = service.request({ pickup: ferry, dropoff: sfo });
    assert.deepEqual(
      service.list('requested').map((t) => t.id),
      [trip.id],
    );

    const accepted = service.accept(trip.id, 'drv-2');
    assert.equal(accepted.status, 'driver_assigned');
    assert.equal(accepted.driver?.name, 'James O.');
    assert.deepEqual(service.list('requested'), []);
    assert.throws(() => service.accept(trip.id, 'drv-3'), { status: 409 });
    assert.throws(() => service.accept('trip-missing', 'drv-3'), { status: 404 });
  });

  it('cancels before the trip starts but not after', () => {
    const { service, advance } = makeService();
    const early = service.request({ pickup: ferry, dropoff: sfo });
    assert.equal(service.cancel(early.id).status, 'cancelled');
    assert.equal(service.cancel(early.id).status, 'cancelled');
    advance(5000);
    assert.equal(service.get(early.id).status, 'cancelled');

    const late = service.request({ pickup: ferry, dropoff: sfo });
    advance(1000);
    assert.equal(service.get(late.id).status, 'driver_assigned');
    advance(2000);
    assert.equal(service.get(late.id).status, 'in_progress');
    assert.throws(() => service.cancel(late.id), { status: 409 });
  });

  it('rejects identical pickup and drop-off, and keeps memory bounded', () => {
    const { service } = makeService({ autoAssign: false });
    assert.throws(() => service.request({ pickup: ferry, dropoff: ferry }), { status: 422 });
    const first = service.request({ pickup: ferry, dropoff: sfo });
    for (let i = 0; i < 3; i++) service.request({ pickup: ferry, dropoff: sfo });
    assert.throws(() => service.get(first.id), { status: 404 });
    assert.equal(service.list().length, 3);
  });
});

describe('request validation and config', () => {
  it('fills known places from the catalogue and rejects bad input', () => {
    const req = parseRideRequest({ pickup: { id: 'ferry-building' }, dropoff: { id: 'sfo' } });
    assert.equal(req.pickup.name, 'Ferry Building');
    assert.throws(() => parseRideRequest({ pickup: { id: 'nowhere' }, dropoff: sfo }), { status: 422 });
    assert.throws(() => parseRideRequest({ pickup: { ...ferry, lat: 120 }, dropoff: sfo }), { status: 422 });
    assert.throws(() => parseRideRequest(undefined), { status: 422 });
  });

  it('reads configuration from the environment with defaults', () => {
    const defaults = loadConfig({});
    assert.equal(defaults.port, 8080);
    assert.equal(defaults.autoAssignDriver, true);
    const custom = loadConfig({ PORT: '3000', SURGE_MULTIPLIER: '1.5', AUTO_ASSIGN_DRIVER: 'false' });
    assert.equal(custom.port, 3000);
    assert.equal(custom.surgeMultiplier, 1.5);
    assert.equal(custom.autoAssignDriver, false);
    assert.throws(() => loadConfig({ PORT: 'abc' }), /PORT/);
  });
});
