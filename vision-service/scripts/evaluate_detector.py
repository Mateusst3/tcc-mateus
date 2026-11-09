"""Evaluate a 52-class YOLO ONNX model against a held-out YOLO-format image set."""

import argparse
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.detectors.onnx import CLASS_CODES, OnnxCardDetector

RANK_CODE = {
    "TWO": "2",
    "THREE": "3",
    "FOUR": "4",
    "FIVE": "5",
    "SIX": "6",
    "SEVEN": "7",
    "EIGHT": "8",
    "NINE": "9",
    "TEN": "10",
    "JACK": "J",
    "QUEEN": "Q",
    "KING": "K",
    "ACE": "A",
}
SUIT_CODE = {"CLUBS": "C", "DIAMONDS": "D", "HEARTS": "H", "SPADES": "S"}


def read_labels(
    path: Path, width: int, height: int
) -> list[tuple[int, tuple[float, float, float, float]]]:
    labels = []
    if not path.exists():
        return labels
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        class_id, cx, cy, box_width, box_height = map(float, line.split())
        labels.append(
            (
                int(class_id),
                (
                    (cx - box_width / 2) * width,
                    (cy - box_height / 2) * height,
                    (cx + box_width / 2) * width,
                    (cy + box_height / 2) * height,
                ),
            )
        )
    return labels


def iou(left: tuple[float, ...], right: tuple[float, ...]) -> float:
    x1, y1 = max(left[0], right[0]), max(left[1], right[1])
    x2, y2 = min(left[2], right[2]), min(left[3], right[3])
    intersection = max(0.0, x2 - x1) * max(0.0, y2 - y1)
    area_left = (left[2] - left[0]) * (left[3] - left[1])
    area_right = (right[2] - right[0]) * (right[3] - right[1])
    union = area_left + area_right - intersection
    return intersection / union if union else 0.0


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", type=Path, required=True)
    parser.add_argument(
        "--images", type=Path, required=True, help="Pasta de imagens reservadas para teste"
    )
    parser.add_argument("--labels", type=Path, required=True, help="Pasta YOLO com os mesmos stems")
    parser.add_argument("--confidence", type=float, default=0.65)
    args = parser.parse_args()
    detector = OnnxCardDetector(args.model, args.confidence)
    true_positives = false_positives = false_negatives = 0
    evaluated_images = 0
    for path in sorted(
        p for p in args.images.rglob("*") if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}
    ):
        with Image.open(path) as source:
            source.load()
            image = np.asarray(source.convert("RGB"))
        height, width = image.shape[:2]
        expected = read_labels(args.labels / f"{path.stem}.txt", width, height)
        actual = detector.detect(image)
        candidates = []
        for prediction_index, prediction in enumerate(actual):
            code = f"{RANK_CODE[prediction.rank.name]}{SUIT_CODE[prediction.suit.name]}"
            class_id = CLASS_CODES.index(code)
            box = prediction.box
            coords = (
                box.x * width,
                box.y * height,
                (box.x + box.width) * width,
                (box.y + box.height) * height,
            )
            for label_index, (label_class, label_box) in enumerate(expected):
                if class_id == label_class:
                    overlap = iou(coords, label_box)
                    if overlap >= 0.5:
                        candidates.append((overlap, prediction_index, label_index))
        matched_predictions: set[int] = set()
        matched_labels: set[int] = set()
        for _, prediction_index, label_index in sorted(candidates, reverse=True):
            if prediction_index not in matched_predictions and label_index not in matched_labels:
                matched_predictions.add(prediction_index)
                matched_labels.add(label_index)
        true_positives += len(matched_predictions)
        false_positives += len(actual) - len(matched_predictions)
        false_negatives += len(expected) - len(matched_labels)
        evaluated_images += 1
    precision = (
        true_positives / (true_positives + false_positives)
        if true_positives + false_positives
        else 0
    )
    recall = (
        true_positives / (true_positives + false_negatives)
        if true_positives + false_negatives
        else 0
    )
    report = {
        "model": detector.model_version,
        "iou_threshold": 0.5,
        "confidence_threshold": args.confidence,
        "images": evaluated_images,
        "classes": len(CLASS_CODES),
        "true_positives": true_positives,
        "false_positives": false_positives,
        "false_negatives": false_negatives,
        "precision": precision,
        "recall": recall,
        "f1": 2 * precision * recall / (precision + recall) if precision + recall else 0,
    }
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
