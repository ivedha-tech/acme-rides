# Rider: promo codes at request time

Component: `acme-rides-backend (+1 more sharing this repo)` (`component:default/acme-rides-backend`)

## Requirement

Resolve ivedha-tech/acme-rides#31: Rider: promo codes at request time. Labels: enhancement. Why now: New, Assigned to you.

## Acceptance criteria

- What ivedha-tech/acme-rides#31 describes works as expected
- Existing tests still pass

## Constraints

- Keep the change to acme-rides-backend unless the plan says why it can’t be
- Reference ivedha-tech/acme-rides#31 in the pull request

## Decisions from plan time

- What discount types and codes does #31 want (percentage, fixed amount, one-off, expiry), and does the discount apply before or after surge?: Percentage codes applied after surge, with the minimum fare kept
- Should the frontend be changed in this PR?: Yes, add the input to RideRequestForm

## This step: Promo codes in backend and request form

Validate and apply promo codes in the backend; add the input in the frontend form.

## Criteria this step implements

- [PROMO-CODE-1] A valid promoCode on estimate or request returns a discounted fare that records the applied code. (new; spec `test/specs/promo-codes.yaml`)
- [PROMO-CODE-2] An unknown, malformed or expired promoCode is rejected with 422 and no ride is created. (new; spec `test/specs/promo-codes.yaml`)
- [PROMO-CODE-3] Requests without a promoCode behave exactly as before. (new; spec `test/specs/promo-codes.yaml`)
- [PROMO-CODE-4] The rider can enter a promo code in the request form and sees the discounted fare. (new; spec `test/specs/promo-codes.yaml`)

## Changes

- business: Fare discount in RideService estimate/request: Apply the discount and record the code on the fare. (`services/backend/src/domain/rideService.ts`, `services/backend/src/domain/fare.ts`, `services/backend/src/domain/types.ts`, `services/backend/src/data/sample.ts`)
- api: promoCode field on POST /rides and /rides/estimate: Accept and validate the optional code, returning 422 when invalid. (`services/backend/src/domain/validation.ts`, `services/backend/src/app.ts`)
- ui: Promo input in RideRequestForm and API client: Riders must be able to enter the code and see the discount. (`services/frontend/src/components/RideRequestForm.tsx`, `services/frontend/src/components/FareSummary.tsx`, `services/frontend/src/api/types.ts`, `services/frontend/src/api/httpClient.ts`, `services/frontend/src/api/mockClient.ts`)
- tests: Backend and frontend tests: Prove each criterion and keep existing tests passing. (`services/backend/test/rideService.test.ts`, `services/backend/test/api.test.ts`, `services/frontend/src/App.test.tsx`, `test/specs/promo-codes.yaml`)
- docs: README: Document the promoCode field, valid codes and the error response. (`README.md`)

## Tests

- [PROMO-CODE-1] a test in `services/backend/test/rideService.test.ts` (to write)
- [PROMO-CODE-2] a test in `services/backend/test/api.test.ts` (to write)
- [PROMO-CODE-3] a test in `services/backend/test/rideService.test.ts` (to write)
- [PROMO-CODE-4] a test in `services/frontend/src/App.test.tsx` (to write)

## Instructions

Implement ivedha-tech/acme-rides#31 (promo codes at request time) in this one PR and reference ivedha-tech/acme-rides#31 in the PR description. Constraint: keep the change to the backend where possible. The frontend (services/frontend) changes only minimally, because riders can't enter a code from the backend alone. Decided: the backend stays in-memory with no new infrastructure (per README and the code tree). No change to the gitops, IaC or kb-docs repos. The acme-rides-frontend component has no step of its own; its folder is named in this step.

Criteria to implement:
- PROMO-CODE-1: A valid promoCode on estimate or request returns a fare with the discount applied and the code recorded on the fare.
- PROMO-CODE-2: An unknown, malformed or expired promoCode is rejected with HTTP 422 and a clear message, and no ride is created.
- PROMO-CODE-3: A request without a promoCode behaves exactly as before (existing tests still pass).
- PROMO-CODE-4: The rider can enter a promo code in the request form and the discounted fare is shown in the fare summary.

Backend: add an optional promoCode to RideRequest and FareEstimate in domain/types.ts. Add a promo catalogue in data/sample.ts. Parse and normalise the code (trim, case-insensitive) in validation.ts. Apply the discount in rideService.estimate/request after surge, keeping the minimum fare, and store the discounted fare on the RideRecord. Frontend: add a promo code input to components/RideRequestForm.tsx. Pass promoCode through api/types.ts, httpClient.ts and mockClient.ts, and show the discount in FareSummary.tsx. Update README.md with the new field and the codes. Create spec test/specs/promo-codes.yaml with the four criteria. Every test added cites its criterion as [ID] in its name, e.g. it('[PROMO-CODE-1] ...').

## Spec first
Criteria this change implements (keep these ids exactly):
- [PROMO-CODE-1] A valid promoCode on estimate or request returns a discounted fare that records the applied code. (new, test/specs/promo-codes.yaml)
- [PROMO-CODE-2] An unknown, malformed or expired promoCode is rejected with 422 and no ride is created. (new, test/specs/promo-codes.yaml)
- [PROMO-CODE-3] Requests without a promoCode behave exactly as before. (new, test/specs/promo-codes.yaml)
- [PROMO-CODE-4] The rider can enter a promo code in the request form and sees the discounted fare. (new, test/specs/promo-codes.yaml)
Write the spec first. Spec files to create or edit (YAML, the existing format: `feature: <ID>`, `title:`, `criteria: [{id, text}]`; removed criteria are deleted from the file):
- test/specs/promo-codes.yaml (feature PROMO-CODE): PROMO-CODE-1 new, PROMO-CODE-2 new, PROMO-CODE-3 new, PROMO-CODE-4 new
Planned tests:
- [PROMO-CODE-1] in services/backend/test/rideService.test.ts
- [PROMO-CODE-2] in services/backend/test/api.test.ts
- [PROMO-CODE-3] in services/backend/test/rideService.test.ts
- [PROMO-CODE-4] in services/frontend/src/App.test.tsx
Every test you add cites the criterion it covers as [ID] in its name, e.g. it('[PROMO-CODE-1] ...').

---

_The plan PlatformNEX drafted for proposal 66c362e6-b91d-4d3b-822d-88d8369e0f15. You chose to write the code yourself: push your work to this branch; the pull request is a draft until you mark it ready._
