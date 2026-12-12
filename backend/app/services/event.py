from datetime import datetime
from decimal import Decimal

from sqlalchemy.orm import Session

from app.models.event import Event
from app.repositories.event import (
    DuplicateEventCodeError,
    create_event,
)


class EventValidationError(ValueError):
    """Raised when event values fail domain validation."""


def persist_event(
    db: Session,
    *,
    event_code: str,
    name: str,
    venue: str,
    category: str,
    event_datetime: datetime,
    ticket_price: Decimal,
    available_seats: int,
) -> Event:
    try:
        event = Event(
            event_code=event_code,
            name=name,
            venue=venue,
            category=category,
            event_datetime=event_datetime,
            ticket_price=ticket_price,
            available_seats=available_seats,
        )
    except (TypeError, ValueError) as error:
        raise EventValidationError(str(error)) from error

    try:
        return create_event(db, event)
    except DuplicateEventCodeError as error:
        raise error
