from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy.orm import Session

from app.models.event import Event
from app.repositories.event import (
    DuplicateEventCodeError,
    add_event_seats as persist_added_seats,
    create_event,
    delete_event,
    event_code_in_use,
    EventHasBookingsError,
    get_event_by_id,
    get_event_by_id_for_update,
    list_upcoming_events,
    search_events,
    update_event,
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


def update_event_record(
    db: Session,
    event_id: int,
    *,
    event_code: str,
    name: str,
    venue: str,
    category: str,
    event_datetime: datetime,
    ticket_price: Decimal,
    available_seats: int,
) -> Event | None:
    event = get_event_by_id(db, event_id)
    if event is None:
        return None

    if event_code_in_use(
        db,
        event_code,
        excluding_event_id=event.id,
    ):
        raise DuplicateEventCodeError(event_code)

    return update_event(
        db,
        event,
        {
            "event_code": event_code,
            "name": name,
            "venue": venue,
            "category": category,
            "event_datetime": event_datetime,
            "ticket_price": ticket_price,
            "available_seats": available_seats,
        },
    )


def delete_event_record(db: Session, event_id: int) -> bool:
    event = get_event_by_id_for_update(db, event_id)
    if event is None:
        return False
    delete_event(db, event)
    return True


def add_seats_to_event(db: Session, event_id: int, seats: int) -> Event | None:
    return persist_added_seats(db, event_id, seats)


def get_upcoming_events(db: Session) -> list[Event]:
    now = datetime.now(timezone.utc)
    return list_upcoming_events(db, now)


class EventSearchValidationError(ValueError):
    """Raised when event search ranges are invalid."""


def _normalize_search_datetime(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def search_event_records(
    db: Session,
    *,
    name: str | None = None,
    venue: str | None = None,
    category: str | None = None,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    min_price: Decimal | None = None,
    max_price: Decimal | None = None,
) -> list[Event]:
    normalized_start = _normalize_search_datetime(start_date)
    normalized_end = _normalize_search_datetime(end_date)

    if normalized_start is not None and normalized_end is not None:
        if normalized_start > normalized_end:
            raise EventSearchValidationError(
                "Start date must be before or equal to end date."
            )
    if min_price is not None and max_price is not None:
        if min_price > max_price:
            raise EventSearchValidationError(
                "Minimum price must be less than or equal to maximum price."
            )

    return search_events(
        db,
        name=name.strip() if name and name.strip() else None,
        venue=venue.strip() if venue and venue.strip() else None,
        category=category.strip() if category and category.strip() else None,
        start_date=normalized_start,
        end_date=normalized_end,
        min_price=min_price,
        max_price=max_price,
    )
