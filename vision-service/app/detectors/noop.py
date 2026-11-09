import numpy as np

from app.schemas import VisionAnalysis


class NoopCardDetector:
    """Valida o pipeline sem produzir identificações falsas antes de existir um modelo."""

    @property
    def model_version(self) -> str:
        return "noop-0"

    def analyze(self, image: np.ndarray) -> VisionAnalysis:
        del image
        return VisionAnalysis()
