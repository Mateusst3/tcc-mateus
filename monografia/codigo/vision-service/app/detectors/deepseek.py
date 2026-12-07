import base64
import json
from io import BytesIO
from typing import Any

import httpx
import numpy as np
from PIL import Image
from pydantic import ValidationError

from app.schemas import (
    CardDetection,
    CardRole,
    NormalizedBoundingBox,
    Rank,
    Suit,
    TableContext,
    VisionAnalysis,
)


class VisionProviderError(Exception):
    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.status_code = status_code


MAX_IMAGE_EDGE = 1280


def _jpeg_base64(image: np.ndarray) -> str:
    picture = Image.fromarray(image)
    width, height = picture.size
    longest = max(width, height)
    if longest > MAX_IMAGE_EDGE:
        scale = MAX_IMAGE_EDGE / longest
        picture = picture.resize(
            (max(1, round(width * scale)), max(1, round(height * scale))),
            Image.Resampling.LANCZOS,
        )
    image_buffer = BytesIO()
    picture.save(image_buffer, format="JPEG", quality=80)
    return base64.b64encode(image_buffer.getvalue()).decode("ascii")


class DeepSeekVisionProvider:
    """Image/context reader. Poker action selection remains in Jason."""

    def __init__(
        self,
        api_key: str | None,
        model: str,
        base_url: str,
        timeout_seconds: float,
    ) -> None:
        self._api_key = api_key.strip() if api_key else None
        self._model = model
        self._base_url = base_url.rstrip("/")
        self._timeout = timeout_seconds

    @property
    def model_version(self) -> str:
        return self._model

    def analyze(self, image: np.ndarray) -> VisionAnalysis:
        if not self._api_key:
            raise VisionProviderError(
                "Serviço de visão sem chave DeepSeek configurada (POKER_VISION_API_KEY).", 503
            )

        image_data = _jpeg_base64(image)
        prompt = (
            "Leia a imagem de uma mesa de poker. Responda apenas JSON. Identifique cada carta "
            "visível, seu papel (HAND para cartas privadas do herói, COMMUNITY para cartas "
            "comunitárias, UNKNOWN se incerto), e caixa aproximada normalizada x,y,width,height "
            "entre 0 e 1. Leia também street (PREFLOP, FLOP, TURN ou RIVER), pot_size e "
            "amount_to_call como números quando claramente visíveis. Não adivinhe valores ou "
            "cartas: use null quando ilegível ou incerto. amount_to_call é o valor adicional que "
            "o herói precisa pagar; pot_size é o pote antes desse pagamento. Formato: "
            '{"cards":[{"rank":"ACE","suit":"SPADES","confidence":0.9,"role":"HAND",'
            '"box":{"x":0.1,"y":0.2,"width":0.1,"height":0.2}}],"table_context":'
            '{"street":"FLOP","street_confidence":0.8,"pot_size":20,"pot_size_confidence":'
            '0.7,"amount_to_call":5,"amount_to_call_confidence":0.8}}'
        )
        try:
            with httpx.Client(timeout=self._timeout) as client:
                response = client.post(
                    f"{self._base_url}/chat/completions",
                    headers={"Authorization": f"Bearer {self._api_key}"},
                    json={
                        "model": self._model,
                        # Card reading does not need the default high-effort chain of thought.
                        "thinking": {"type": "disabled"},
                        "messages": [
                            {"role": "system", "content": "Responda somente com JSON válido."},
                            {
                                "role": "user",
                                "content": [
                                    {"type": "text", "text": prompt},
                                    {
                                        "type": "image_url",
                                        "image_url": {
                                            "url": f"data:image/jpeg;base64,{image_data}"
                                        },
                                    },
                                ],
                            },
                        ],
                        "response_format": {"type": "json_object"},
                    },
                )
        except httpx.TimeoutException as error:
            raise VisionProviderError(
                "O DeepSeek demorou demais para analisar a imagem.", 504
            ) from error
        except httpx.HTTPError as error:
            raise VisionProviderError(
                "Não foi possível conectar ao serviço DeepSeek.", 503
            ) from error

        if response.status_code == 401:
            raise VisionProviderError("A chave configurada para o DeepSeek foi rejeitada.", 503)
        if response.status_code == 429:
            raise VisionProviderError(
                "Limite de requisições do DeepSeek atingido. Tente novamente.", 503
            )
        if response.is_error:
            raise VisionProviderError(
                f"O DeepSeek recusou a análise (HTTP {response.status_code}).", 502
            )
        try:
            envelope = response.json()
            content = envelope["choices"][0]["message"]["content"]
            payload = json.loads(content)
            return self._parse_analysis(payload)
        except (KeyError, IndexError, TypeError, ValueError, ValidationError) as error:
            raise VisionProviderError(
                "O DeepSeek retornou uma leitura em formato inválido.", 502
            ) from error

    @staticmethod
    def _parse_analysis(payload: Any) -> VisionAnalysis:
        if not isinstance(payload, dict):
            raise ValueError("expected object")
        detections = []
        for card in payload.get("cards", []):
            if not isinstance(card, dict):
                continue
            # The prompt permits null for unreadable/face-down cards. Preserve the
            # readable detections rather than rejecting the entire table snapshot.
            if card.get("rank") is None or card.get("suit") is None:
                continue
            box = None
            try:
                if isinstance(card.get("box"), dict):
                    box = NormalizedBoundingBox.model_validate(card["box"])
            except ValidationError:
                box = None
            detections.append(
                CardDetection(
                    rank=Rank(str(card["rank"]).upper()),
                    suit=Suit(str(card["suit"]).upper()),
                    confidence=float(card.get("confidence", 0.5)),
                    box=box,
                    role=CardRole(str(card.get("role", "UNKNOWN")).upper()),
                )
            )
        context = payload.get("table_context") or {}
        if not isinstance(context, dict):
            context = {}
        street = context.get("street")
        if street is not None:
            street = str(street).upper()
            if street not in {"PREFLOP", "FLOP", "TURN", "RIVER"}:
                street = None
        pot_size = _number_or_none(context.get("pot_size"))
        amount_to_call = _number_or_none(context.get("amount_to_call"))
        context_payload = {
            "street": street,
            "street_confidence": context.get("street_confidence") if street else None,
            "pot_size": pot_size,
            "pot_size_confidence": context.get("pot_size_confidence")
            if pot_size is not None
            else None,
            "amount_to_call": amount_to_call,
            "amount_to_call_confidence": context.get("amount_to_call_confidence")
            if amount_to_call is not None
            else None,
        }
        return VisionAnalysis(detections=detections, table_context=TableContext(**context_payload))


def _number_or_none(value: Any) -> float | None:
    if value is None or isinstance(value, bool):
        return None
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number if np.isfinite(number) and number >= 0 else None
