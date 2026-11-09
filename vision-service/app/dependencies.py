from functools import lru_cache

from app.config import get_settings
from app.detectors import CardDetector, build_detector


@lru_cache
def get_detector() -> CardDetector:
    return build_detector(get_settings())
