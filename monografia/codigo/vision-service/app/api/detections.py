from io import BytesIO
from typing import Annotated
from uuid import uuid4

import numpy as np
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from PIL import Image, UnidentifiedImageError
from starlette.concurrency import run_in_threadpool

from app.config import Settings, get_settings
from app.dependencies import get_detector
from app.detectors import CardDetector
from app.detectors.deepseek import VisionProviderError
from app.schemas import DetectionResponse, ImageMetadata

router = APIRouter(prefix="/v1", tags=["detections"])
ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp"}


@router.post("/card-detections", response_model=DetectionResponse)
async def create_card_detection(
    image: Annotated[UploadFile, File(description="Imagem JPEG, PNG ou WebP da mesa")],
    settings: Annotated[Settings, Depends(get_settings)],
    detector: Annotated[CardDetector, Depends(get_detector)],
) -> DetectionResponse:
    if image.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Formato não suportado. Envie JPEG, PNG ou WebP.",
        )

    content = await image.read(settings.max_image_bytes + 1)
    if len(content) > settings.max_image_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"A imagem excede o limite de {settings.max_image_bytes} bytes.",
        )

    try:
        with Image.open(BytesIO(content)) as source:
            source.load()
            image_format = source.format or "UNKNOWN"
            rgb_image = source.convert("RGB")
            pixels = np.asarray(rgb_image)
    except (UnidentifiedImageError, OSError, ValueError) as error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="O arquivo enviado não contém uma imagem válida.",
        ) from error

    try:
        analysis = await run_in_threadpool(detector.analyze, pixels)
    except VisionProviderError as error:
        raise HTTPException(status_code=error.status_code, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Não foi possível analisar a imagem. Você pode preencher as cartas manualmente.",
        ) from error

    detections = [
        detection
        for detection in analysis.detections
        if settings.detector_backend == "deepseek"
        or detection.confidence >= settings.confidence_threshold
    ]

    return DetectionResponse(
        detection_id=f"det_{uuid4().hex}",
        model_version=detector.model_version,
        image=ImageMetadata(
            width=rgb_image.width,
            height=rgb_image.height,
            format=image_format,
        ),
        detections=detections,
        table_context=analysis.table_context,
    )
