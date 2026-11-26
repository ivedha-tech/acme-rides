# acme-rides / frontend

rider web app

- Stack: react-spa
- Port: 8080, health at `GET /healthz`
- Environments: dit2
- Built by Cloud Build (`cloudbuild-mgmt.yaml`), deployed by Argo CD from the app's GitOps repository.

Created by PlatformNEX (greenfield).

## Deploy (dit2)

A push to `main` under `services/frontend/**` runs the `cb-acme-rides-frontend-dit2` Cloud Build trigger. It builds and pushes the image, then opens a pull request in `acme-rides-gitops` (`apps/acme-rides/frontend/dit2`). Merging that pull request lets Argo CD roll it out.
