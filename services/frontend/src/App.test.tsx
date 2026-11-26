import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { createMockApi } from './api/mockClient';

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
