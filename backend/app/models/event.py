from datetime import datetime
from decimal import Decimal, InvalidOperation

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    Integer,
    Numeric,
    String,
    UniqueConstraint,
)
from sqlalchemy.dialects.mysql import DATETIME
from sqlalchemy.engine import Dialect
from sqlalchemy.orm import Mapped, mapped_column, validates
from sqlalchemy.types import TypeEngine

from app.models.user import UTCDateTime
from app.core.database import Base


class EventDateTime(UTCDateTime):
    cache_ok = True

    def load_dialect_impl(self, dialect: Dialect) -> TypeEngine[datetime]:
        if dialect.name == "mysql":
            return dialect.type_descriptor(DATETIME(fsp=6))
        return dialect.type_descriptor(DateTime(timezone=True))


class Event(Base):
    __tablename__ = "events"
    __table_args__ = (
        UniqueConstraint("event_code", name="uq_events_event_code"),
        CheckConstraint("ticket_price >= 0", name="ck_events_ticket_price_nonnegative"),
        CheckConstraint(
            "available_seats >= 0",
            name="ck_events_available_seats_nonnegative",
        ),
        {"mysql_engine": "InnoDB"},
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    event_code: Mapped[str] = mapped_column(String(50), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    venue: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(50), nullable=False)
    event_datetime: Mapped[datetime] = mapped_column(
        EventDateTime(timezone=True),
        nullable=False,
    )
    ticket_price: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    available_seats: Mapped[int] = mapped_column(Integer, nullable=False)

    @validates("event_code", "name", "venue", "category")
    def validate_nonempty_text(self, key: str, value: str) -> str:
        if not isinstance(value, str) or not value.strip():
            raise ValueError(f"{key} cannot be empty.")
        return value.strip()

    @validates("event_datetime")
    def validate_event_datetime(self, key: str, value: datetime) -> datetime:
        if not isinstance(value, datetime):
            raise ValueError(f"{key} must be a valid datetime.")
        return value

    @validates("ticket_price")
    def validate_ticket_price(self, key: str, value: Decimal) -> Decimal:
        try:
            price = Decimal(str(value))
        except (InvalidOperation, TypeError, ValueError) as error:
            raise ValueError(f"{key} must be a valid decimal amount.") from error
        if not price.is_finite() or price < 0:
            raise ValueError(f"{key} cannot be negative.")
        return price

    @validates("available_seats")
    def validate_available_seats(self, key: str, value: int) -> int:
        if isinstance(value, bool) or not isinstance(value, int) or value < 0:
            raise ValueError(f"{key} must be a non-negative whole number.")
        return value
