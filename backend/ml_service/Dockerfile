FROM python:3.11-slim

# Minimal runtime libs for OpenCV and ONNX Runtime on slim Linux
RUN apt-get update && apt-get install -y --no-install-recommends \
    libglib2.0-0 \
    libgomp1 \
    && rm -rf /var/lib/apt/lists/*

RUN useradd -m -u 1000 user

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PORT=8001 \
    HOME=/home/user \
    OMP_NUM_THREADS=1 \
    ORT_INTRA_OP_NUM_THREADS=1 \
    MODEL_CACHE_DIR=/tmp/agrigani \
    SUPABASE_MODELS_BUCKET=agrigani-models \
    SUPABASE_MODEL_OBJECT=best.onnx

WORKDIR /app

COPY requirements-inference.txt .
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements-inference.txt

COPY --chown=user:user app ./app

USER 1000

EXPOSE 8001

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8001} --workers 1"]
