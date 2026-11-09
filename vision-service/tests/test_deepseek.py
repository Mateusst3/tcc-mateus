import httpx
import numpy as np
import pytest

from app.detectors.deepseek import DeepSeekVisionProvider, VisionProviderError


def test_unreadable_cards_do_not_discard_readable_cards():
    analysis = DeepSeekVisionProvider._parse_analysis({
        "cards": [
            {"rank": "ACE", "suit": "SPADES", "confidence": 0.98},
            {"rank": None, "suit": None, "confidence": 0},
            {"rank": "KING", "suit": None, "confidence": 0},
        ],
        "table_context": {"street": "RIVER", "pot_size": None, "pot_size_confidence": 0},
    })
    assert len(analysis.detections) == 1
    assert analysis.detections[0].rank == "ACE"
    assert analysis.table_context.street == "RIVER"
    assert analysis.table_context.pot_size_confidence is None


@pytest.mark.parametrize(
    ("failure", "status", "message"),
    [
        (401, 503, "rejeitada"),
        (429, 503, "Limite"),
        (500, 502, "HTTP 500"),
        ("timeout", 504, "demorou"),
        ("connection", 503, "conectar"),
        ("invalid_json", 502, "formato inválido"),
        ("invalid_card", 502, "formato inválido"),
    ],
)
def test_provider_errors_are_safe_and_actionable(monkeypatch, failure, status, message):
    real_client = httpx.Client

    def respond(request):
        if failure == "timeout":
            raise httpx.ReadTimeout("upstream timeout", request=request)
        if failure == "connection":
            raise httpx.ConnectError("upstream unavailable", request=request)
        if isinstance(failure, int):
            return httpx.Response(failure, json={"error": "private upstream details"})
        content = (
            "not json" if failure == "invalid_json"
            else '{"cards":[{"rank":"BAD","suit":"SPADES"}]}'
        )
        return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})

    monkeypatch.setattr(
        "app.detectors.deepseek.httpx.Client",
        lambda **kwargs: real_client(transport=httpx.MockTransport(respond), **kwargs),
    )
    provider = DeepSeekVisionProvider("test-secret", "test-model", "https://example.test", 1)
    with pytest.raises(VisionProviderError) as caught:
        provider.analyze(np.zeros((24, 32, 3), dtype=np.uint8))
    assert caught.value.status_code == status
    assert message in str(caught.value)
    assert "test-secret" not in str(caught.value)
    assert "private upstream details" not in str(caught.value)
