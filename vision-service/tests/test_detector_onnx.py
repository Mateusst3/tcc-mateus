from app.detectors.onnx import CLASS_CODES, OnnxCardDetector


def test_class_order_covers_standard_deck() -> None:
    assert len(CLASS_CODES) == 52
    assert len(set(CLASS_CODES)) == 52
    assert CLASS_CODES[:3] == ["AC", "2C", "3C"]
    assert CLASS_CODES[-1] == "KS"


def test_nms_suppresses_overlapping_same_class_and_keeps_other_class() -> None:
    boxes = [
        (0.0, 0.0, 20.0, 20.0),
        (1.0, 1.0, 21.0, 21.0),
        (1.0, 1.0, 21.0, 21.0),
    ]
    scores = [0.9, 0.8, 0.7]
    class_ids = [0, 0, 1]

    assert OnnxCardDetector._non_maximum_suppression(boxes, scores, class_ids) == [0, 2]
