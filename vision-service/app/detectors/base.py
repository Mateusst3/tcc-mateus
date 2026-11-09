from typing import Protocol

import numpy as np

from app.schemas import VisionAnalysis


class CardDetector(Protocol):
    @property
    def model_version(self) -> str: ...

    def analyze(self, image: np.ndarray) -> VisionAnalysis: ...
