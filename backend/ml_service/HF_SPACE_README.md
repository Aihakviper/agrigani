---
title: AgriGani ML Service
emoji: 🌱
colorFrom: green
colorTo: yellow
sdk: docker
app_port: 7860
pinned: false
---

# AgriGani ML Service (YOLOv8)

Crop disease classification API for cashew, cassava, maize, and tomato (22 classes, 89.39% held-out test accuracy).

## Required Hugging Face Space Secrets & Variables

Set these under **Space Settings -> Variables and secrets**:

- **Secrets:**
  - `SUPABASE_SERVICE_ROLE_KEY`: Supabase `service_role` key (used to fetch `best.pt` from the private `agrigani-models` bucket)
  - `ML_API_KEY`: Shared secret sent by Django in the `X-ML-API-Key` header on `POST /predict/`
- **Variables:**
  - `SUPABASE_URL`: `https://<project-ref>.supabase.co`
  - `SUPABASE_MODELS_BUCKET`: `agrigani-models`
  - `SUPABASE_MODEL_OBJECT`: `best.pt`
  - `ML_ALLOWED_IMAGE_HOSTS`: `<project-ref>.supabase.co`
  - `ML_CORS_ORIGINS`: `https://<your-django-domain>`

## Endpoints

- `GET /health` — model readiness check
- `GET /model/info` — model metadata and 22 supported class names
- `POST /predict/` — disease classification (requires `X-ML-API-Key` when configured)
