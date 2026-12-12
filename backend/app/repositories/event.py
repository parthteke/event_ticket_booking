from datetime import datetime
from decimal import Decimal

from sqlalchemy import MetaData, Table, inspect, select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app.models.event import Event


class DuplicateEventCodeError(Exception):
    """Raised when the database rejects an event code that is already used."""


class EventHasBookingsError(Exception):
    """Raised when an event cannot be deleted without removing booking history."""


def get_event_by_code(db: Session, event_code: str) -> Event | None:
    return db.scalar(select(Event).where(Event.event_code == event_code))


def get_event_by_id(db: Session, event_id: int) -> Event | None:
    return db.get(Event, event_id)


def get_event_by_id_for_update(db: Session, event_id: int) -> Event | None:
    statement = select(Event).where(Event.id == event_id).with_for_update()
    return db.scalar(statement)


def event_code_in_use(
    db: Session,
    event_code: str,
    *,
    excluding_event_id: int,
) -> bool:
    statement = select(Event.id).where(
        Event.event_code == event_code,
        Event.id != excluding_event_id,
    )
    return db.scalar(statement) is not None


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


def update_event(db: Session, event: Event, updates: dict[str, object]) -> Event:
    for field, value in updates.items():
        setattr(event, field, value)

    try:
        db.flush()
    except IntegrityError as error:
        db.rollback()
        if _is_duplicate_event_code_error(error):
            raise DuplicateEventCodeError(event.event_code) from error
        raise

    db.commit()
    db.refresh(event)
    return event


def _event_has_bookings(db: Session, event_id: int) -> bool:
    bind = db.get_bind()
    inspector = inspect(bind)
    if not inspector.has_table("bookings"):
        return False

    booking_columns = {
        column["name"] for column in inspector.get_columns("bookings")
    }
    if "event_id" not in booking_columns:
        return False

    bookings = Table("bookings", MetaData(), autoload_with=bind)
    statement = (
        select(bookings.c.event_id)
        .where(bookings.c.event_id == event_id)
        .limit(1)
    )
    return db.scalar(statement) is not None


def _is_foreign_key_violation(error: IntegrityError) -> bool:
    original_error = error.orig
    error_arguments = getattr(original_error, "args", ())
    error_code = error_arguments[0] if error_arguments else None
    if str(error_code) in {"1451", "23503"}:
        return True

    sqlstate = getattr(original_error, "sqlstate", None)
    if str(sqlstate) == "23503":
        return True

    return "foreign key constraint failed" in str(original_error).casefold()


def delete_event(db: Session, event: Event) -> None:
    if _event_has_bookings(db, event.id):
        raise EventHasBookingsError(event.id)

    db.delete(event)
    try:
        db.flush()
    except IntegrityError as error:
        db.rollback()
        if _is_foreign_key_violation(error):
            raise EventHasBookingsError(event.id) from error
        raise
    db.commit()


def add_event_seats(
    db: Session,
    event_id: int,
    seats: int,
) -> Event | None:
    event = get_event_by_id_for_update(db, event_id)
    if event is None:
        return None

    event.available_seats += seats
    try:
        db.flush()
        db.commit()
        db.refresh(event)
    except SQLAlchemyError:
        db.rollback()
        raise
    return event
