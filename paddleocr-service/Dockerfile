# syntax=docker/dockerfile:1.4
FROM python:3.11-slim

# libgl1 + libglib2.0-0: required by opencv-python-headless on Debian slim.
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgomp1 curl libgl1 libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt .
# Install RapidOCR without pulling opencv-python (GUI build needs libxcb).
RUN pip install --no-cache-dir -r requirements.txt \
    && pip install --no-cache-dir --no-deps rapidocr-onnxruntime==1.4.4

COPY app ./app

# Pre-download ONNX models at build time (also cached in /data at runtime).
ENV HOME=/data
RUN mkdir -p /data && python -c "from rapidocr_onnxruntime import RapidOCR; RapidOCR()"

ENV PORT=8080
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=10s --retries=5 --start-period=120s \
  CMD curl -f http://127.0.0.1:8080/health || exit 1

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8080"]
