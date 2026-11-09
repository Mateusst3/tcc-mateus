from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.api.detections import router as detections_router
from app.api.health import router as health_router
from app.config import get_settings
from app.dependencies import get_detector


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    get_detector()
    yield


settings = get_settings()
app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    lifespan=lifespan,
)
app.include_router(health_router)
app.include_router(detections_router)
