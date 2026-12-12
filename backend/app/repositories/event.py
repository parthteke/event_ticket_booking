from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.event import Event


class DuplicateEventCodeError(Exception):
    """Raised when the database rejects an event code that is already used."""


def get_event_by_code(db: Session, event_code: str) -> Event | None:
    return db.scalar(select(Event).where(Event.event_code == event_code))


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
