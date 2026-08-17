"""Pitomo PaddleOCR microservice — CPU-only OCR via RapidOCR (ONNX Runtime)."""

from __future__ import annotations

import logging
import os
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from pydantic import BaseModel, Field
from rapidocr_onnxruntime import RapidOCR

logger = logging.getLogger("pitomo.paddleocr")
logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))

_ocr: RapidOCR | None = None


def _load_engine() -> RapidOCR:
    global _ocr
    if _ocr is None:
        logger.info("loading RapidOCR engine (CPU / ONNX Runtime)")
        _ocr = RapidOCR()
        logger.info("RapidOCR engine ready")
    return _ocr


@asynccontextmanager
async def lifespan(_app: FastAPI):
    _load_engine()
    yield


app = FastAPI(title="Pitomo PaddleOCR", version="1.0.0", lifespan=lifespan)


class OCRBlock(BaseModel):
    text: str
    confidence: float
    box: list[list[float]]


class OCRResponse(BaseModel):
    text: str
    blocks: list[OCRBlock]
    language: str | None = None


def _normalize_box(box: Any) -> list[list[float]]:
    if box is None:
        return []
    return [[float(x), float(y)] for x, y in box]


def _run_ocr(image_bytes: bytes) -> OCRResponse:
    engine = _load_engine()
    result, _elapsed = engine(image_bytes)
    if not result:
        return OCRResponse(text="", blocks=[])

    blocks: list[OCRBlock] = []
    lines: list[str] = []
    for item in result:
        if len(item) < 3:
            continue
        box_raw, text_raw, score_raw = item[0], item[1], item[2]
        text = str(text_raw).strip()
        if not text:
            continue
        confidence = float(score_raw) if score_raw is not None else 0.0
        blocks.append(
            OCRBlock(
                text=text,
                confidence=confidence,
                box=_normalize_box(box_raw),
            )
        )
        lines.append(text)

    return OCRResponse(text="\n".join(lines), blocks=blocks)


@app.get("/health")
def health() -> dict[str, Any]:
    ready = _ocr is not None
    return {"status": "ok" if ready else "starting", "model_loaded": ready}


@app.post("/ocr", response_model=OCRResponse)
async def ocr(
    request: Request,
    file: UploadFile | None = File(default=None),
) -> OCRResponse:
    if file is not None and file.filename:
        data = await file.read()
        if not data:
            raise HTTPException(status_code=400, detail="empty upload")
        return _run_ocr(data)

    content_type = request.headers.get("content-type", "")
    if "application/json" in content_type:
        payload = await request.json()
        image_path = payload.get("image_path") if isinstance(payload, dict) else None
        if not image_path:
            raise HTTPException(status_code=400, detail='JSON body must include "image_path"')
        if not os.path.isfile(image_path):
            raise HTTPException(status_code=404, detail=f"image not found: {image_path}")
        with open(image_path, "rb") as fh:
            return _run_ocr(fh.read())

    raise HTTPException(
        status_code=400,
        detail='provide multipart file (field: file) or JSON {"image_path": "..."}',
    )
