from datetime import datetime
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.event import Event


class DuplicateEventCodeError(Exception):
    """Raised when the database rejects an event code that is already used."""


def get_event_by_code(db: Session, event_code: str) -> Event | None:
    return db.scalar(select(Event).where(Event.event_code == event_code))


def list_upcoming_events(db: Session, now: datetime) -> list[Event]:
    statement = (
        select(Event)
        .where(Event.event_datetime > now)
        .order_by(Event.event_datetime.asc(), Event.id.asc())
    )
    return list(db.scalars(statement).all())


def search_events(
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
    statement = select(Event)

    if name:
        statement = statement.where(Event.name.ilike(f"%{name}%"))
    if venue:
        statement = statement.where(Event.venue.ilike(f"%{venue}%"))
    if category:
        statement = statement.where(Event.category.ilike(category))
    if start_date is not None:
        statement = statement.where(Event.event_datetime >= start_date)
    if end_date is not None:
        statement = statement.where(Event.event_datetime <= end_date)
    if min_price is not None:
        statement = statement.where(Event.ticket_price >= min_price)
    if max_price is not None:
        statement = statement.where(Event.ticket_price <= max_price)

    statement = statement.order_by(Event.event_datetime.asc(), Event.id.asc())
    return list(db.scalars(statement).all())


def _is_duplicate_event_code_error(error: IntegrityError) -> bool:
    original_error = error.orig
    error_arguments = getattr(original_error, "args", ())
    error_code = error_arguments[0] if error_arguments else None
    message = str(original_error).casefold()

    if str(error_code) == "1062":
        return "uq_events_event_code" in message or "event_code" in message
    if str(error_code) == "23505":
        return "uq_events_event_code" in message or "events.event_code" in message
    return "unique constraint failed: events.event_code" in message


def create_event(db: Session, event: Event) -> Event:
    db.add(event)
    try:
        db.flush()
    except IntegrityError as error:
        if _is_duplicate_event_code_error(error):
            db.rollback()
            raise DuplicateEventCodeError(event.event_code) from error
        db.rollback()
        raise
    db.commit()
    db.refresh(event)
    return event
