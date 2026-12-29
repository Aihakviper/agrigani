# Known Issues and Roadmap

## Resolved in current branch

- Frontend conflict markers were removed and the AgriSight UI from `main`
  (`4e5e5ad6`) is integrated with the Django REST API (`index.html`,
  `diagnose.html`, `history.html`, `diseases.html`, `vendors.html`, `login.html`).
- `DiseaseViewSet`, `VendorViewSet`, `ProductViewSet`, and `VendorProductViewSet`
  are public read-only; writes are managed through Django Admin.
- `DiagnosisViewSet.statistics` requires JWT authentication and is scoped to the
  authenticated user's diagnoses.
- Image-quality, human/non-crop, and centroid OOD rejection are active in the ML
  pipeline.
- ML service hardened with allowlisted image hosts, `X-ML-API-Key` protection,
  env-driven CORS, sanitized 500 errors, Supabase `agrigani-models` ONNX weight
  downloading, and lightweight ONNX Runtime Docker packaging for Render.
- Django Supabase Storage upload/delete (`agrigani-images`) uses the Storage
  REST API directly and cleans up rejected/failed/deleted diagnosis images.

## P1: MVP reliability

- Add automated end-to-end tests for authentication, diagnosis, history, and
  vendor referrals.
- Add DRF rate limiting on auth and diagnosis endpoints.
- Add a confidence/rejection policy validated on an independent field dataset.

## Model findings

The current 22-class held-out evaluation reports 89.39% overall accuracy.
Tomato is the weakest crop at 77.14%, followed by maize at 85.75%.

Priority review groups:

- Maize leaf blight vs. maize leaf spot
- Tomato leaf blight vs. Septoria leaf spot
- Tomato leaf blight vs. Verticillium wilt
- Tomato leaf curl vs. Septoria leaf spot

Review labels, duplicates, leakage, class balance, and image quality before
focused retraining.

## Marketplace roadmap

The vendor feature now matches verified regional vendors to active in-stock
products associated with the diagnosed disease treatment. It does not yet
calculate distance or record leads.

Recommended sequence:

1. Add vendor ownership and self-service onboarding.
2. Add WhatsApp contact and stock-update workflows.
3. Calculate distance when farmer and vendor coordinates are available.
4. Rank by relevance, distance, availability, price freshness, and rating.
5. Track calls/WhatsApp inquiries before building checkout.
6. Consider Paystack or Flutterwave only after validating transaction demand.

## Production readiness

- Use PostgreSQL rather than SQLite.
- Use managed object storage for diagnosis images.
- Set `DEBUG=False`, a strong secret, HTTPS, and explicit allowed hosts.
- Add Redis-backed throttling/caching for multi-instance deployment.
- Add monitoring, error tracking, backups, and data-retention rules.
