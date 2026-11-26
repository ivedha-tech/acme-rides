# acme-rides / backend

Node.js TypeScript REST API for rides, fare estimates and trip status, in-memory sample data, no database

- Stack: node-api
- Port: 8080, health at `GET /healthz`
- Environments: dit2
- Built by Cloud Build (`cloudbuild-mgmt.yaml`), deployed by Argo CD from the app's GitOps repository.

Created by PlatformNEX (greenfield).

## API

JSON in and out; errors are `{ "message": "..." }`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/healthz` | Liveness: `{"status":"ok","service":"backend"}` |
| GET | `/places`, `/drivers` | Sample pickup/drop-off places and drivers |
| POST | `/rides/estimate` | Fare estimate for `{pickup, dropoff}` |
| POST | `/rides` | Request a ride (201, returns the trip) |
| GET | `/rides?status=requested` | List rides, newest first (drivers look for `requested`) |
| GET | `/rides/:id` | Trip status |
| POST | `/rides/:id/accept` | Driver accepts a ride: `{ "driverId": "drv-1" }` |
| POST | `/rides/:id/cancel` | Cancel before the trip starts |

A place is `{id, name, lat, lng}`; for known place ids (see `/places`) `{ "id": "sfo" }` is enough.
Trips go `requested` → `driver_assigned` → `arriving` → `in_progress` → `completed` (or `cancelled`).

## Configuration (environment variables)

`PORT` (8080), `SURGE_MULTIPLIER` (1), `TRIP_STEP_MS` (5000), `AUTO_ASSIGN_DRIVER` (true),
`CORS_ALLOWED_ORIGIN` (unset), `MAX_RIDES` (1000). See `.env.example`. All data is in memory and
the service writes no files.

## Develop

```
npm ci
npm test        # compiles to .test-build/ and runs node:test
npm run dev     # build and start on $PORT
```

## Tracing

OpenTelemetry tracing starts only when `OTEL_EXPORTER_OTLP_ENDPOINT` is set (service name from `OTEL_SERVICE_NAME`, default `acme-rides-backend`). Unset, nothing is sent.

## Deploy (dit2)

A push to `main` under `services/backend/**` runs the `cb-acme-rides-backend-dit2` Cloud Build trigger. It builds and pushes the image, then opens a pull request in `acme-rides-gitops` (`apps/acme-rides/backend/dit2`). Merging that pull request lets Argo CD roll it out.
