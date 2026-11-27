import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { createMockApi } from './api/mockClient';
import type { RideApi, RideRequest } from './api/types';

describe('rider flow', () => {
  it('estimates a fare, requests a ride, and lets the rider cancel', async () => {
    const api = createMockApi({ latencyMs: 0, stepMs: 60_000 });
    render(<App api={api} pollIntervalMs={60_000} />);

    const request = screen.getByRole('button', { name: 'Request ride' });
    expect(request).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Pickup'), { target: { value: 'ferry-building' } });
    fireEvent.change(screen.getByLabelText('Drop-off'), { target: { value: 'sfo' } });

    const fare = await screen.findByLabelText('Fare estimate');
    expect(fare).toHaveTextContent(/\$\d+\.\d{2}/);
    expect(request).toBeEnabled();

    fireEvent.click(request);
    expect(await screen.findByRole('heading', { name: 'Looking for a driver…' })).toBeInTheDocument();
    expect(screen.getByLabelText('Fare estimate')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel ride' }));
    expect(await screen.findByRole('heading', { name: 'Trip cancelled' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Book another ride' }));
    expect(await screen.findByRole('button', { name: 'Request ride' })).toBeDisabled();
  });

  it('refuses identical pickup and drop-off', () => {
    render(<App api={createMockApi({ latencyMs: 0 })} />);
    fireEvent.change(screen.getByLabelText('Pickup'), { target: { value: 'sfo' } });
    fireEvent.change(screen.getByLabelText('Drop-off'), { target: { value: 'sfo' } });
    expect(screen.getByText(/can’t be the same place/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Request ride' })).toBeDisabled();
  });
});

describe('promo codes', () => {
  const fareSummary = () => screen.getByLabelText('Fare estimate');
  const amountOf = (el: HTMLElement) => Number(/Estimated fare\$(\d+\.\d{2})/.exec(el.textContent ?? '')?.[1]);

  function chooseRoute() {
    fireEvent.change(screen.getByLabelText('Pickup'), { target: { value: 'ferry-building' } });
    fireEvent.change(screen.getByLabelText('Drop-off'), { target: { value: 'sfo' } });
  }

  it('[PROMO-CODE-4] lets the rider enter a promo code and shows the discounted fare', async () => {
    const api = createMockApi({ latencyMs: 0, stepMs: 60_000 });
    render(<App api={api} pollIntervalMs={60_000} />);
    chooseRoute();

    const full = amountOf(await screen.findByLabelText('Fare estimate'));
    expect(full).toBeGreaterThan(0);
    expect(fareSummary()).not.toHaveTextContent(/Promo/);

    const apply = screen.getByRole('button', { name: 'Apply' });
    expect(apply).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Promo code'), { target: { value: ' welcome10 ' } });
    fireEvent.click(apply);

    await waitFor(() => expect(fareSummary()).toHaveTextContent('Promo WELCOME10'));
    const discounted = amountOf(fareSummary());
    expect(discounted).toBeCloseTo(full * 0.9, 2);
    expect(fareSummary()).toHaveTextContent(`−$${(full - discounted).toFixed(2)}`);

    fireEvent.click(screen.getByRole('button', { name: 'Request ride' }));
    expect(await screen.findByRole('heading', { name: 'Looking for a driver…' })).toBeInTheDocument();
    expect(fareSummary()).toHaveTextContent('Promo WELCOME10');
    expect(amountOf(fareSummary())).toBe(discounted);
  });

  it('[PROMO-CODE-4] shows why a code was refused and restores the fare when it is cleared', async () => {
    render(<App api={createMockApi({ latencyMs: 0 })} />);
    chooseRoute();
    const full = amountOf(await screen.findByLabelText('Fare estimate'));

    const promo = screen.getByLabelText('Promo code');
    fireEvent.change(promo, { target: { value: 'SPRING25' } });
    fireEvent.keyDown(promo, { key: 'Enter' });
    expect(await screen.findByRole('alert')).toHaveTextContent('Promo code SPRING25 has expired');
    expect(screen.queryByLabelText('Fare estimate')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Request ride' })).toBeDisabled();

    fireEvent.change(promo, { target: { value: '' } });
    expect(amountOf(await screen.findByLabelText('Fare estimate'))).toBe(full);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Request ride' })).toBeEnabled();
  });

  it('[PROMO-CODE-3] sends no promo code when the rider leaves the field empty', async () => {
    const mock = createMockApi({ latencyMs: 0, stepMs: 60_000 });
    const requests: RideRequest[] = [];
    const api: RideApi = {
      ...mock,
      estimateFare: (req) => (requests.push(req), mock.estimateFare(req)),
      requestRide: (req) => (requests.push(req), mock.requestRide(req)),
    };
    render(<App api={api} pollIntervalMs={60_000} />);
    chooseRoute();
    await screen.findByLabelText('Fare estimate');
    fireEvent.click(screen.getByRole('button', { name: 'Request ride' }));
    await screen.findByRole('heading', { name: 'Looking for a driver…' });

    expect(requests.length).toBeGreaterThanOrEqual(2);
    for (const req of requests) expect(req.promoCode).toBeUndefined();
    expect(fareSummary()).not.toHaveTextContent(/Promo/);
  });
});
