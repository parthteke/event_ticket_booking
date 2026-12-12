from datetime import datetime
from decimal import Decimal
import re

from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator


_CATEGORY_PATTERN = re.compile(r"^[A-Za-z][A-Za-z0-9 &'’-]*$")


class EventCreate(BaseModel):
    event_code: str = Field(min_length=1, max_length=50)
    name: str = Field(min_length=1, max_length=255)
    venue: str = Field(min_length=1, max_length=255)
    category: str = Field(min_length=1, max_length=50)
    event_datetime: datetime
    ticket_price: Decimal = Field(ge=0)
    available_seats: int = Field(ge=0)

    @field_validator(
        "event_code",
        "name",
        "venue",
        "category",
    )
    @classmethod
    def validate_nonempty_text(cls, value: str) -> str:
        if not isinstance(value, str) or not value.strip():
            raise ValueError("Text fields must not be empty.")
        return value.strip()

    @field_validator("category")
    @classmethod
    def validate_category(cls, value: str) -> str:
        if not _CATEGORY_PATTERN.fullmatch(value):
            raise ValueError("Category is invalid.")
        return value

    @field_validator("available_seats")
    @classmethod
    def validate_whole_seats(cls, value: int) -> int:
        if isinstance(value, bool):
            raise ValueError("Available seats must be a whole number.")
        return value


class EventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_code: str
    name: str
    venue: str
    category: str
    event_datetime: datetime
    ticket_price: Decimal
    available_seats: int


class AddSeatsRequest(BaseModel):
    seats: StrictInt = Field(gt=0)
