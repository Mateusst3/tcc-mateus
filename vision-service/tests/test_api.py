import base64
from io import BytesIO

import numpy as np
from fastapi.testclient import TestClient
from PIL import Image

from app.dependencies import get_detector
from app.detectors.deepseek import DeepSeekVisionProvider
from app.detectors.noop import NoopCardDetector
from app.main import app


def setup_function() -> None:
    app.dependency_overrides[get_detector] = lambda: NoopCardDetector()


def teardown_function() -> None:
    app.dependency_overrides.clear()


def create_test_image() -> bytes:
    output = BytesIO()
    Image.new("RGB", (320, 240), color="green").save(output, format="JPEG")
    return output.getvalue()


def test_health() -> None:
    with TestClient(app) as client:
        response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_detection_contract_with_noop_detector() -> None:
    with TestClient(app) as client:
        response = client.post(
            "/v1/card-detections",
            files={"image": ("table.jpg", create_test_image(), "image/jpeg")},
        )

    assert response.status_code == 200
    payload = response.json()
    assert payload["detection_id"].startswith("det_")
    assert payload["model_version"] == "noop-0"
    assert payload["image"] == {"width": 320, "height": 240, "format": "JPEG"}
    assert payload["detections"] == []
    assert payload["table_context"] == {
        "street": None,
        "street_confidence": None,
        "pot_size": None,
        "pot_size_confidence": None,
        "amount_to_call": None,
        "amount_to_call_confidence": None,
    }


def test_rejects_non_image_file() -> None:
    with TestClient(app) as client:
        response = client.post(
            "/v1/card-detections",
            files={"image": ("table.txt", b"not an image", "text/plain")},
        )

    assert response.status_code == 415


def test_deepseek_parser_keeps_card_without_valid_box() -> None:
    analysis = DeepSeekVisionProvider._parse_analysis(
        {
            "cards": [
                {
                    "rank": "ace",
                    "suit": "spades",
                    "confidence": 0.9,
                    "role": "hand",
                    "box": {"x": 0.9, "y": 0, "width": 0.2, "height": 0.2},
                }
            ],
            "table_context": {
                "street": "flop",
                "street_confidence": 0.8,
                "pot_size": 20,
                "pot_size_confidence": 0.7,
                "amount_to_call": 5,
                "amount_to_call_confidence": 0.6,
            },
        }
    )

    assert len(analysis.detections) == 1
    assert analysis.detections[0].box is None
    assert analysis.detections[0].role == "HAND"
    assert analysis.table_context.street == "FLOP"
    assert analysis.table_context.pot_size == 20
    assert analysis.table_context.amount_to_call == 5


def test_deepseek_without_key_returns_manual_fallback_error() -> None:
    app.dependency_overrides[get_detector] = lambda: DeepSeekVisionProvider(
        api_key=None, model="deepseek-flash", base_url="https://api.deepseek.com", timeout_seconds=1
    )
    with TestClient(app) as client:
        response = client.post(
            "/v1/card-detections",
            files={"image": ("table.jpg", create_test_image(), "image/jpeg")},
        )

    assert response.status_code == 503
    assert "POKER_VISION_API_KEY" in response.json()["detail"]


def test_deepseek_request_uses_image_and_json_mode(monkeypatch) -> None:
    captured = {}

    class FakeResponse:
        status_code = 200
        is_error = False

        def json(self):
            content = '{"cards":[],"table_context":{"street":"FLOP"}}'
            return {"choices": [{"message": {"content": content}}]}

    class FakeClient:
        def __init__(self, timeout):
            captured["timeout"] = timeout

        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return None

        def post(self, url, headers, json):
            captured.update({"url": url, "headers": headers, "payload": json})
            return FakeResponse()

    monkeypatch.setattr("app.detectors.deepseek.httpx.Client", FakeClient)
    provider = DeepSeekVisionProvider("secret", "deepseek-flash", "https://api.deepseek.com/", 12)
    result = provider.analyze(np.zeros((8, 12, 3), dtype=np.uint8))

    assert result.table_context.street == "FLOP"
    assert captured["url"] == "https://api.deepseek.com/chat/completions"
    assert captured["headers"]["Authorization"] == "Bearer secret"
    assert captured["payload"]["model"] == "deepseek-flash"
    assert captured["payload"]["thinking"] == {"type": "disabled"}
    assert captured["payload"]["response_format"] == {"type": "json_object"}
    image_part = captured["payload"]["messages"][1]["content"][1]
    assert image_part["image_url"]["url"].startswith("data:image/jpeg;base64,")

    provider.analyze(np.zeros((1800, 2400, 3), dtype=np.uint8))
    encoded = captured["payload"]["messages"][1]["content"][1]["image_url"]["url"].split(",", 1)[1]
    resized = Image.open(BytesIO(base64.b64decode(encoded)))
    assert max(resized.size) == 1280
