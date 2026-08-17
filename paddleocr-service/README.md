# Pitomo PaddleOCR Service

CPU-only OCR microservice for Pitomo passport scanning. Uses **RapidOCR** with **ONNX Runtime** instead of full PaddleOCR + PaddlePaddle — smaller image, lower RAM, no GPU required (suitable for RP01: 16 CPU / 31 GB RAM).

## Why RapidOCR?

| | RapidOCR (this service) | Full PaddleOCR |
|---|-------------------------|----------------|
| Runtime | ONNX Runtime (CPU) | PaddlePaddle |
| Image size | ~500 MB | ~2+ GB |
| RAM | ~1–2 GB | ~2–4 GB |
| GPU | Not required | Optional |

RapidOCR reuses PaddleOCR ONNX models and returns text + bounding boxes with confidence scores.

## API

### `GET /health`

```json
{"status": "ok", "model_loaded": true}
```

### `POST /ocr`

**Multipart** (preferred — worker sends image bytes):

```bash
curl -F "file=@passport.jpg" http://pitomo-paddleocr:8080/ocr
```

**JSON** (when image path is visible inside the container):

```bash
curl -H "Content-Type: application/json" \
  -d '{"image_path": "/data/passport_scans/scan.jpg"}' \
  http://pitomo-paddleocr:8080/ocr
```

**Response:**

```json
{
  "text": "line1\nline2",
  "blocks": [
    {"text": "line1", "confidence": 0.97, "box": [[10, 20], [100, 20], [100, 40], [10, 40]]}
  ],
  "language": null
}
```

## Docker

| Parameter | Value |
|-----------|-------|
| Service | `pitomo-paddleocr` |
| Container | `pitomo_paddleocr` |
| Port (internal) | `8080` |
| Volume | `.docker-volumes/paddleocr` → `/data` (model cache) |
| Resources | 3 GB RAM, 3 CPU |

Models are downloaded at **image build** and cached in `/data` (`HOME=/data`) on first run.

## Local dev

```bash
cd paddleocr-service
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8080
```
