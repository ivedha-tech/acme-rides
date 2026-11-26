import { useState } from 'react';
import { api as defaultApi } from './api';
import type { RideApi, Trip } from './api/types';
import { RideRequestForm } from './components/RideRequestForm';
import { TripTracker } from './components/TripTracker';
import { config } from './config';

interface Props {
  api?: RideApi;
  pollIntervalMs?: number;
}

export function App({ api = defaultApi, pollIntervalMs = config.pollIntervalMs }: Props) {
  const [trip, setTrip] = useState<Trip | null>(null);

  return (
    <div className="shell">
      <header>
        <h1>acme-rides</h1>
        <p className="muted">Request a ride, see the fare up front, and follow your trip.</p>
      </header>
      <main>
        {trip ? (
          <TripTracker
            key={trip.id}
            api={api}
            initialTrip={trip}
            pollIntervalMs={pollIntervalMs}
            onDone={() => setTrip(null)}
          />
        ) : (
          <RideRequestForm api={api} onRequested={setTrip} />
        )}
      </main>
    </div>
  );
}
