from enum import StrEnum

from pydantic import BaseModel, Field, model_validator


class Rank(StrEnum):
    TWO = "TWO"
    THREE = "THREE"
    FOUR = "FOUR"
    FIVE = "FIVE"
    SIX = "SIX"
    SEVEN = "SEVEN"
    EIGHT = "EIGHT"
    NINE = "NINE"
    TEN = "TEN"
    JACK = "JACK"
    QUEEN = "QUEEN"
    KING = "KING"
    ACE = "ACE"


class Suit(StrEnum):
    CLUBS = "CLUBS"
    DIAMONDS = "DIAMONDS"
    HEARTS = "HEARTS"
    SPADES = "SPADES"


class CardRole(StrEnum):
    UNKNOWN = "UNKNOWN"
    HAND = "HAND"
    COMMUNITY = "COMMUNITY"


class NormalizedBoundingBox(BaseModel):
    x: float = Field(ge=0, le=1)
    y: float = Field(ge=0, le=1)
    width: float = Field(gt=0, le=1)
    height: float = Field(gt=0, le=1)

    @model_validator(mode="after")
    def fits_inside_image(self):
        if self.x + self.width > 1 or self.y + self.height > 1:
            raise ValueError("bounding box must fit inside normalized image bounds")
        return self


class CardDetection(BaseModel):
    rank: Rank
    suit: Suit
    confidence: float = Field(ge=0, le=1)
    box: NormalizedBoundingBox | None = None
    role: CardRole = CardRole.UNKNOWN


class TableContext(BaseModel):
    street: str | None = None
    street_confidence: float | None = Field(default=None, ge=0, le=1)
    pot_size: float | None = Field(default=None, ge=0)
    pot_size_confidence: float | None = Field(default=None, ge=0, le=1)
    amount_to_call: float | None = Field(default=None, ge=0)
    amount_to_call_confidence: float | None = Field(default=None, ge=0, le=1)

    @model_validator(mode="after")
    def confidence_requires_value(self):
        for value, confidence in (
            (self.street, self.street_confidence),
            (self.pot_size, self.pot_size_confidence),
            (self.amount_to_call, self.amount_to_call_confidence),
        ):
            if value is None and confidence is not None:
                raise ValueError("confidence requires a detected value")
        return self


class VisionAnalysis(BaseModel):
    detections: list[CardDetection] = Field(default_factory=list)
    table_context: TableContext = Field(default_factory=TableContext)


class ImageMetadata(BaseModel):
    width: int = Field(gt=0)
    height: int = Field(gt=0)
    format: str


class DetectionResponse(BaseModel):
    detection_id: str
    model_version: str
    image: ImageMetadata
    detections: list[CardDetection]
    table_context: TableContext = Field(default_factory=TableContext)
