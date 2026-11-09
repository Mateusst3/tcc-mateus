#!/usr/bin/env python3
"""Smoke-test the running Compose services and the full play agent path."""

import json
import os
import struct
import urllib.error
import urllib.request
import zlib

API_URL = os.environ.get("API_BASE_URL", "http://localhost:8080").rstrip("/")
VISION_URL = os.environ.get("VISION_BASE_URL", "http://localhost:8000").rstrip("/")


def get_json(url: str) -> dict:
    with urllib.request.urlopen(url, timeout=10) as response:
        return json.load(response)


def post_json(url: str, payload: dict) -> dict:
    request = urllib.request.Request(
        url,
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=15) as response:
        return json.load(response)


def png_1x1() -> bytes:
    def chunk(kind: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(b"\x00\x22\x55\x33"))
        + chunk(b"IEND", b"")
    )


def post_detection() -> dict | None:
    boundary = "pokerassist-smoke-boundary"
    image = png_1x1()
    body = (
        f"--{boundary}\r\nContent-Disposition: form-data; name=\"image\"; filename=\"table.png\"\r\n"
        "Content-Type: image/png\r\n\r\n"
    ).encode() + image + f"\r\n--{boundary}--\r\n".encode()
    request = urllib.request.Request(
        f"{VISION_URL}/v1/card-detections",
        data=body,
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        payload = json.loads(error.read())
        if error.code == 503 and "POKER_VISION_API_KEY" in payload.get("detail", ""):
            print("OK: DeepSeek key missing; manual image-entry fallback is available")
            return None
        raise


def expect_error(payload: dict, reason_fragment: str) -> None:
    response = post_json(f"{API_URL}/api/play", payload)
    assert response["action"] == "ERROR", response
    assert reason_fragment in response.get("reason", "").lower(), response


def main() -> None:
    assert get_json(f"{API_URL}/health")["status"] == "UP"
    assert get_json(f"{VISION_URL}/health")["status"] == "ok"
    detection = post_detection()
    if detection is not None:
        assert detection["model_version"].startswith(("deepseek-", "noop-", "onnx-")), detection
        assert detection["image"] == {"width": 1, "height": 1, "format": "PNG"}, detection
        assert isinstance(detection["detections"], list), detection
        assert set(detection["table_context"]) == {
            "street", "street_confidence", "pot_size", "pot_size_confidence",
            "amount_to_call", "amount_to_call_confidence",
        }, detection

    request = {
        "hand": [{"rank": "QUEEN", "suit": "SPADES"}, {"rank": "JACK", "suit": "DIAMONDS"}],
        "community": [],
        "heroPlayerId": "hero",
        "opponentsInHand": 2,
        "potSize": 20,
        "amountToCall": 5,
        "history": [
            {"playerId": "opponent-1", "street": "PREFLOP", "action": "RAISE", "amount": 6},
            {"playerId": "opponent-2", "street": "PREFLOP", "action": "CALL", "amount": 6},
        ],
    }
    result = post_json(f"{API_URL}/api/play", request)
    summary = result["analysis"]["opponentRangeSummary"]
    assert summary["modeledOpponents"] == 2, result
    assert summary["aggressiveActions"] == 1 and summary["calls"] == 1, result
    assert result["analysis"]["potOddsStatus"] == "AVAILABLE", result
    assert abs(result["analysis"]["potOdds"] - 0.2) < 0.0001, result

    expect_error(
        {
            "hand": [{"rank": "ACE", "suit": "SPADES"}, {"rank": "KING", "suit": "HEARTS"}],
            "community": [{"rank": "ACE", "suit": "SPADES"}, {"rank": "TWO", "suit": "CLUBS"}, {"rank": "THREE", "suit": "DIAMONDS"}],
            "opponentsInHand": 1,
        },
        "duplicate",
    )
    invalid_history = {**request, "history": [{"playerId": "opponent-1", "street": "PREFLOP", "action": "RAISE", "amount": 0}]}
    expect_error(invalid_history, "positive amount")
    expect_error(
        {
            "hand": [{"rank": "ACE", "suit": "SPADES"}, {"rank": "KING", "suit": "HEARTS"}],
            "community": [],
            "potSize": 10,
        },
        "provided together",
    )
    print("OK: Compose health, vision contract, raise/call agent flow, duplicate-card and history validation")


if __name__ == "__main__":
    try:
        main()
    except (AssertionError, urllib.error.URLError, TimeoutError) as error:
        raise SystemExit(f"FAIL: {error}") from error
