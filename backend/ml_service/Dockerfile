FROM python:3.11-slim

# Runtime libraries required by OpenCV and PyTorch on slim Linux images
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 \
    libglib2.0-0 \
    libgomp1 \
    && rm -rf /var/lib/apt/lists/*

# Hugging Face Spaces runs containers as UID 1000
RUN useradd -m -u 1000 user

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PORT=7860 \
    HOME=/home/user \
    YOLO_CONFIG_DIR=/tmp/ultralytics \
    MODEL_CACHE_DIR=/tmp/agrigani \
    SUPABASE_MODELS_BUCKET=agrigani-models \
    SUPABASE_MODEL_OBJECT=best.pt

WORKDIR /app

# Install CPU-only PyTorch first so ultralytics reuses it instead of pulling CUDA wheels
COPY requirements-inference.txt .
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu \
        torch torchvision && \
    pip install --no-cache-dir -r requirements-inference.txt

# Copy inference application and OOD class centroids
COPY --chown=user:user app ./app

USER 1000

EXPOSE 7860

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-7860}"]
