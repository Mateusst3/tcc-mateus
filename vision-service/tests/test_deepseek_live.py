"""Explicit opt-in: calls the configured provider and may incur API usage charges."""

import os
from io import BytesIO
from time import monotonic

import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw, ImageFont

from app.config import get_settings
from app.dependencies import get_detector
from app.main import app

pytestmark = pytest.mark.skipif(
    os.environ.get("POKER_TEST_DEEPSEEK_LIVE") != "1",
    reason="Set POKER_TEST_DEEPSEEK_LIVE=1 to call the real provider using .env",
)


def controlled_table_image() -> bytes:
    """Synthetic legible cards; a connectivity/contract check, not a photo benchmark."""
    image = Image.new("RGB", (960, 640), "#165337")
    draw = ImageDraw.Draw(image)
    title = ImageFont.load_default(size=36)
    rank_font = ImageFont.load_default(size=84)
    suit_font = ImageFont.load_default(size=32)
    draw.text((40, 24), "HERO HAND - PREFLOP", fill="white", font=title)
    for x, rank, suit, color in [(170, "A", "SPADES", "black"), (510, "K", "HEARTS", "red")]:
        draw.rounded_rectangle((x, 100, x + 270, 460), radius=16, fill="white")
        draw.text((x + 30, 120), rank, fill=color, font=rank_font)
        draw.text((x + 30, 260), suit, fill=color, font=suit_font)
    draw.text((40, 510), "POT: 20", fill="white", font=title)
    draw.text((40, 565), "AMOUNT TO CALL: 5", fill="white", font=title)
    output = BytesIO()
    image.save(output, format="PNG")
    return output.getvalue()


def test_live_deepseek_through_detection_endpoint():
    get_settings.cache_clear()
    get_detector.cache_clear()
    try:
        settings = get_settings()
        assert settings.detector_backend == "deepseek", "Configure the DeepSeek backend in .env"
        assert settings.api_key and settings.api_key.strip(), "Missing POKER_VISION_API_KEY"
        started = monotonic()
        with TestClient(app) as client:
            response = client.post(
                "/v1/card-detections",
                files={"image": ("controlled-table.png", controlled_table_image(), "image/png")},
            )
        elapsed = monotonic() - started
        # The service only returns sanitized provider errors; never print settings or headers.
        assert response.status_code == 200, (
            f"Vision HTTP {response.status_code}: {response.json().get('detail')}"
        )
        payload = response.json()
        assert payload["model_version"] == settings.deepseek_model
        assert payload["image"] == {"width": 960, "height": 640, "format": "PNG"}
        cards = {(card["rank"], card["suit"]) for card in payload["detections"]}
        assert cards == {("ACE", "SPADES"), ("KING", "HEARTS")}, payload["detections"]
        assert len(payload["detections"]) == 2
        context = payload["table_context"]
        assert context["street"] == "PREFLOP", context
        assert context["pot_size"] == 20, context
        assert context["amount_to_call"] == 5, context
        print(f"Live DeepSeek: HTTP 200, 2 correct cards and table context, {elapsed:.2f}s")
    finally:
        get_settings.cache_clear()
        get_detector.cache_clear()
