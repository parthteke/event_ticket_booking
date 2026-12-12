from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest
from sqlalchemy import text

from app.models.event import Event
from app.repositories.event import EventHasBookingsError, delete_event


def test_delete_rejects_event_with_booking_and_preserves_history(db_session):
    event = Event(
        event_code="EVT-DELETE-BOOKED",
        name="Booked Event",
        venue="Test Hall",
        category="Music",
        event_datetime=datetime.now(timezone.utc) + timedelta(days=1),
        ticket_price=Decimal("25.00"),
        available_seats=10,
    )
    db_session.add(event)
    db_session.commit()
    db_session.execute(
        text(
            "CREATE TABLE bookings ("
            "id INTEGER PRIMARY KEY, "
            "event_id INTEGER NOT NULL)"
        )
    )
    db_session.execute(
        text("INSERT INTO bookings (id, event_id) VALUES (1, :event_id)"),
        {"event_id": event.id},
    )
    db_session.commit()

    with pytest.raises(EventHasBookingsError):
        delete_event(db_session, event)

    assert db_session.get(Event, event.id) is not None
    assert (
        db_session.execute(
            text("SELECT event_id FROM bookings WHERE id = 1")
        ).scalar_one()
        == event.id
    )
