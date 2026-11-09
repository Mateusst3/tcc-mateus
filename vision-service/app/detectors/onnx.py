from pathlib import Path

import numpy as np
from onnxruntime import InferenceSession
from PIL import Image

from app.schemas import CardDetection, CardRole, NormalizedBoundingBox, Rank, Suit, VisionAnalysis

INPUT_SIZE = 640
CLASS_CODES = [
    f"{rank}{suit}"
    for suit in ("C", "D", "H", "S")
    for rank in ("A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K")
]
RANKS = {
    "A": Rank.ACE,
    "2": Rank.TWO,
    "3": Rank.THREE,
    "4": Rank.FOUR,
    "5": Rank.FIVE,
    "6": Rank.SIX,
    "7": Rank.SEVEN,
    "8": Rank.EIGHT,
    "9": Rank.NINE,
    "10": Rank.TEN,
    "J": Rank.JACK,
    "Q": Rank.QUEEN,
    "K": Rank.KING,
}
SUITS = {"C": Suit.CLUBS, "D": Suit.DIAMONDS, "H": Suit.HEARTS, "S": Suit.SPADES}


class OnnxCardDetector:
    """YOLOv8 52-class detector exported as (1, 56, 8400) ONNX output."""

    def __init__(self, model_path: Path, confidence_threshold: float) -> None:
        if not model_path.is_file():
            raise FileNotFoundError(f"Modelo ONNX não encontrado: {model_path}")
        self._session = InferenceSession(str(model_path), providers=["CPUExecutionProvider"])
        self._input_name = self._session.get_inputs()[0].name
        self._confidence_threshold = confidence_threshold
        self._model_version = f"onnx-{model_path.stem}"

    @property
    def model_version(self) -> str:
        return self._model_version

    def detect(self, image: np.ndarray) -> list[CardDetection]:
        height, width = image.shape[:2]
        scale = min(INPUT_SIZE / width, INPUT_SIZE / height)
        resized_width, resized_height = round(width * scale), round(height * scale)
        resized = Image.fromarray(image).resize(
            (resized_width, resized_height), Image.Resampling.BILINEAR
        )
        canvas = np.full((INPUT_SIZE, INPUT_SIZE, 3), 114, dtype=np.uint8)
        pad_x, pad_y = (INPUT_SIZE - resized_width) // 2, (INPUT_SIZE - resized_height) // 2
        canvas[pad_y : pad_y + resized_height, pad_x : pad_x + resized_width] = np.asarray(resized)
        tensor = canvas.astype(np.float32).transpose(2, 0, 1)[None, ...] / 255.0
        output = self._session.run(None, {self._input_name: tensor})[0]
        predictions = np.asarray(output)
        if predictions.ndim != 3 or predictions.shape[0] != 1:
            raise ValueError(
                f"Saída ONNX incompatível: shape {predictions.shape}; esperado (1, 56, N)"
            )
        if predictions.shape[1] == 56:
            predictions = predictions[0].T
        elif predictions.shape[2] == 56:
            predictions = predictions[0]
        else:
            raise ValueError(
                f"Saída ONNX incompatível: shape {predictions.shape}; esperado 56 canais"
            )

        boxes: list[tuple[float, float, float, float]] = []
        scores: list[float] = []
        class_ids: list[int] = []
        for row in predictions:
            if row.shape[0] != 56:
                continue
            class_id = int(np.argmax(row[4:]))
            confidence = float(row[4 + class_id])
            if confidence < self._confidence_threshold:
                continue
            center_x, center_y, box_width, box_height = (float(value) for value in row[:4])
            left = max(0.0, (center_x - box_width / 2 - pad_x) / scale)
            top = max(0.0, (center_y - box_height / 2 - pad_y) / scale)
            right = min(float(width), (center_x + box_width / 2 - pad_x) / scale)
            bottom = min(float(height), (center_y + box_height / 2 - pad_y) / scale)
            if right <= left or bottom <= top:
                continue
            boxes.append((left, top, right, bottom))
            scores.append(confidence)
            class_ids.append(class_id)

        keep = self._non_maximum_suppression(boxes, scores, class_ids)
        detections = []
        for index in keep:
            code = CLASS_CODES[class_ids[index]]
            rank_code, suit_code = code[:-1], code[-1]
            left, top, right, bottom = boxes[index]
            detections.append(
                CardDetection(
                    rank=RANKS[rank_code],
                    suit=SUITS[suit_code],
                    confidence=scores[index],
                    box=NormalizedBoundingBox(
                        x=left / width,
                        y=top / height,
                        width=(right - left) / width,
                        height=(bottom - top) / height,
                    ),
                    role=CardRole.UNKNOWN,
                )
            )
        return detections

    def analyze(self, image: np.ndarray) -> VisionAnalysis:
        return VisionAnalysis(detections=self.detect(image))

    @staticmethod
    def _non_maximum_suppression(
        boxes: list[tuple[float, float, float, float]],
        scores: list[float],
        class_ids: list[int],
        iou_threshold: float = 0.45,
    ) -> list[int]:
        kept: list[int] = []
        for class_id in set(class_ids):
            remaining = [
                i for i, current_class in enumerate(class_ids) if current_class == class_id
            ]
            remaining.sort(key=scores.__getitem__, reverse=True)
            while remaining:
                best = remaining.pop(0)
                kept.append(best)
                x1, y1, x2, y2 = boxes[best]
                rest = []
                for candidate in remaining:
                    a1, b1, a2, b2 = boxes[candidate]
                    intersection = max(0.0, min(x2, a2) - max(x1, a1)) * max(
                        0.0, min(y2, b2) - max(y1, b1)
                    )
                    area_best = (x2 - x1) * (y2 - y1)
                    area_candidate = (a2 - a1) * (b2 - b1)
                    union = area_best + area_candidate - intersection
                    if union == 0 or intersection / union <= iou_threshold:
                        rest.append(candidate)
                remaining = rest
        return sorted(kept, key=scores.__getitem__, reverse=True)
