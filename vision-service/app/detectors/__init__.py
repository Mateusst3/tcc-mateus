from app.config import Settings
from app.detectors.base import CardDetector
from app.detectors.deepseek import DeepSeekVisionProvider
from app.detectors.noop import NoopCardDetector
from app.detectors.onnx import OnnxCardDetector


def build_detector(settings: Settings) -> CardDetector:
    if settings.detector_backend == "noop":
        return NoopCardDetector()
    if settings.detector_backend == "onnx":
        return OnnxCardDetector(settings.model_path, settings.confidence_threshold)
    if settings.detector_backend == "deepseek":
        return DeepSeekVisionProvider(
            api_key=settings.api_key,
            model=settings.deepseek_model,
            base_url=settings.deepseek_base_url,
            timeout_seconds=settings.deepseek_timeout_seconds,
        )
    raise ValueError(f"Detector não suportado: {settings.detector_backend}")


__all__ = ["CardDetector", "build_detector"]
