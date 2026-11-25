# Student Beneficiary Management System (SBMS)

TriageFlow is a Student Beneficiary Management System with beneficiary and assistance workflows, flood triage, and duplicate-record review.

## Architecture

- **`backend-api/` (Node.js/Express):** Core web server, handles user authentication, PostgreSQL database operations, and API routing.
- **`ml-service/` (Python/FastAPI):** Hosts the XGBoost flood-triage pipeline and Random Forest duplicate-detection model, with SHAP explanations for triage.
- **`frontend-ui/` (Vue.js):** Browser interface for beneficiary, institution, triage, assistance, reporting, and administration workflows.

## Local Development Setup

### 1. Core Backend (Node.js)
```bash
cd backend-api
npm install
# Copy .env.example to .env and add your PostgreSQL credentials
npm start
```

### 2. Machine Learning API (Python)
```bash
cd ml-service
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

## Deployment

The deployed environment uses Neon for PostgreSQL, Render for the Node.js API and Python ML service, and Cloudflare with the Namecheap-registered domain for frontend delivery. Provider-specific settings and secrets are configured in the respective service environments. The Render service definitions are in `render.yaml`.

## Duplicate Review, Evaluation and Retraining

Registration and batch screening share the same name, national-ID and date-of-birth normalization, feature calculations, candidate threshold and ML fallback. A flagged registration is held with its submitted details until an officer resolves it:

- **Confirm Duplicate** keeps the existing beneficiary and records a positive human label.
- **Keep Both** creates the pending beneficiary as a separate record and records a negative human label.
- **Reject New Submission** rejects the pending registration, requires a reason, and does not add a duplicate-classifier label.

The merge action is not implemented. Reviewed labels are stored with the exact model features. A System Admin can run **Train from reviewed feedback** after at least 50 reviewed pairs have accumulated, including at least 10 examples of each class and a leakage-resistant identity-grouped holdout. A candidate replaces the active model only when its holdout F1 and recall are no worse than the incumbent on the same reviewed-pair holdout. The active model artifact and evaluation record are persisted in Neon so they survive Render restarts.

For an evaluation that also measures candidate-filter misses, prepare a manually adjudicated, de-identified record cohort and save it as `SBMS_Data/registration_aligned_labeled_records.json`. Each record must include `record_id`, `reviewed_entity_id`, `full_name`, `national_identification_number`, and `date_of_birth`. Run `npm run evaluate:duplicates` from `backend-api` with `DUPLICATE_EVAL_INPUT` pointing to the cohort and `ML_SERVICE_URL` set to the deployed ML service base URL. The evaluator generates record pairs and applies the same live candidate gate and feature pipeline; it reports results for the supplied cohort and sampling design. It does not invent labels or replace the existing Febrl2 benchmark results.

The API and ML Render services must use the same Neon `DATABASE_URL` and the same `ML_RETRAIN_TOKEN` secret. The database migration is applied by the API startup command in `render.yaml`.

### Auth0 user and role management

The **User Management** page is restricted to accounts whose verified Auth0 token contains the `System Admin` role. Role assignments are made through the Auth0 Management API from the backend; the Management API client secret must never be added to the frontend.

Configure the `sbms-api` Render service with `AUTH0_MGMT_CLIENT_ID` and `AUTH0_MGMT_CLIENT_SECRET` from a machine-to-machine application authorized for the Auth0 Management API. Grant it `read:users`, `read:roles`, `read:role_members`, `update:users`, `create:role_members`, and `delete:role_members`. `AUTH0_MGMT_AUDIENCE` should be `https://<your-auth0-tenant-domain>/api/v2/`. The existing `AUTH0_ISSUER_BASE_URL` supplies the tenant domain unless `AUTH0_DOMAIN` is set explicitly.

The Auth0 Post Login Action must add the assigned Auth0 role names to the same namespaced claim the application already reads. For example:

```js
exports.onExecutePostLogin = async (event, api) => {
  const roles = event.authorization?.roles || [];
  api.idToken.setCustomClaim('https://sbms.org/roles', roles);
  api.accessToken.setCustomClaim('https://sbms.org/roles', roles);
};
```

Deploy and enable that Action in the tenant's Login flow. Without this claim, an assigned account will continue to appear as pending and protected API requests will remain denied. After a role change, the user should sign out and sign in again (or refresh the pending-approval page) to obtain a token with the updated claim. The application prevents users from changing their own role and prevents removal of the last System Admin.
