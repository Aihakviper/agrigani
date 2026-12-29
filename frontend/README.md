# Frontend integration

The design imported from GitHub main (`4e5e5ad6`) now uses the existing Django API.

## Run locally

From the repository root, in separate terminals:

```powershell
py -3.11 backend/manage.py migrate
py -3.11 backend/manage.py seed_data
py -3.11 backend/manage.py runserver 127.0.0.1:8000
```

```powershell
cd backend/ml_service
py -3.11 -m uvicorn app.main:app --host 127.0.0.1 --port 8001
```

```powershell
py -3.11 -m http.server 5500 --directory frontend
```

Open http://127.0.0.1:5500/login.html. Create an account, upload a JPEG/PNG (maximum
5 MB), and create or select a farmer profile. Successful diagnoses are saved by
Django automatically; history supports reopening and deleting your records.
Use the same hostname consistently (localhost or 127.0.0.1).

`js/api.js` defaults to port 8000 locally and `/api/v1/` on the same origin in
production. For a separate API origin, set `window.AGRIGANI_API_BASE` before
loading `api.js` and allow the frontend origin in backend `CORS_ORIGINS`.
The API URL is public configuration; never place secrets in frontend JavaScript.
Keep `ENABLE_MOCK_ML_FALLBACK=False` in the backend environment. The trained
YOLO weights must be available as documented in the root README.

## Session and API behavior

- Bearer tokens live in sessionStorage; sign out or closing the tab removes them.
- Expired tokens return HTTP 401 and redirect to sign-in.
- Diagnosis sends multipart `image` and `farmer_id`; farmer ownership is checked.
- Confidence uses Django's 0–100 `confidence_score`; treatment and vendor data
  come from `disease_details.treatments` and `recommended_vendors`.
- Failed requests show errors, never fabricated predictions. After a timeout,
  check history before retrying because the server may have completed the scan.
- History and statistics are scoped to the current account. History loads all
  API pages; replace with server-side pagination when record volumes grow.
- `index.html`, `diseases.html`, and `vendors.html` load public health, disease,
  and verified vendor data from the Django API.

## Verify

```powershell
py -3.11 backend/manage.py test agrigani_core.api.tests --noinput
Get-ChildItem frontend/js/*.js | ForEach-Object { node --check $_.FullName }
```

Manually verify login errors, registration, profile creation, a real scan,
refreshing history, reopening and deleting a result, sign-out, and an unavailable
ML service. The automated backend tests mock inference and storage; they do not
validate model accuracy or live model availability.

Browser contract test (requires Python with Playwright and Microsoft Edge):

```powershell
python -m pip install playwright
python frontend/tests/browser_flow.py
```

The browser test uses intercepted API fixtures and covers registration, token
headers, farmer creation, upload/result mapping, history reload/reopen/delete,
mobile width, failed-scan retry, and expired-session redirect. It does not call
the live ML service.
