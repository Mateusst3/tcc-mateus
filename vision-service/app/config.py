from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_prefix="POKER_VISION_",
        extra="ignore",
    )

    app_name: str = "Poker Vision Service"
    environment: str = "development"
    detector_backend: Literal["noop", "onnx", "deepseek"] = "deepseek"
    model_path: Path = Path("models/cards.onnx")
    confidence_threshold: float = Field(default=0.65, ge=0, le=1)
    max_image_bytes: int = Field(default=8 * 1024 * 1024, gt=0)
    api_key: str | None = None
    deepseek_model: str = "deepseek-flash"
    deepseek_base_url: str = "https://api.deepseek.com"
    deepseek_timeout_seconds: float = Field(default=45, gt=0, le=180)


@lru_cache
def get_settings() -> Settings:
    return Settings()
