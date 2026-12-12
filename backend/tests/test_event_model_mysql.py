from datetime import datetime, timedelta, timezone
from decimal import Decimal
from uuid import uuid4

import pytest
from sqlalchemy.exc import IntegrityError


def _event_model():
    from app.models.event import Event

    return Event


def _event_values():
    return {
        "event_code": f"EVT-{uuid4().hex}",
        "name": "MySQL Persistence Event",
        "venue": "Test Hall",
        "category": "Music",
        "event_datetime": datetime.now(timezone.utc) + timedelta(days=30),
        "ticket_price": Decimal("25.00"),
        "available_seats": 40,
    }


def test_event_model_creates_with_valid_data_and_persists_to_mysql(mysql_db_session):
    Event = _event_model()
    values = _event_values()
    event = Event(**values)

    mysql_db_session.add(event)
    mysql_db_session.commit()
    mysql_db_session.expire(event)

    stored_event = mysql_db_session.get(Event, event.id)
    assert stored_event is not None
    for field, value in values.items():
        assert getattr(stored_event, field) == value


@pytest.mark.parametrize(
    "required_field",
    [
        "event_code",
        "name",
        "venue",
        "category",
        "event_datetime",
        "ticket_price",
        "available_seats",
    ],
)
def test_mysql_requires_event_fields(mysql_db_session, required_field):
    Event = _event_model()
    values = _event_values()
    del values[required_field]

    mysql_db_session.add(Event(**values))
    with pytest.raises(IntegrityError):
        mysql_db_session.commit()

    mysql_db_session.rollback()


def test_mysql_rejects_duplicate_event_code(mysql_db_session):
    Event = _event_model()
    values = _event_values()
    event_code = values["event_code"]
    mysql_db_session.add(Event(**values))
    mysql_db_session.commit()

    duplicate_values = _event_values()
    duplicate_values["event_code"] = event_code
    mysql_db_session.add(Event(**duplicate_values))
    with pytest.raises(IntegrityError):
        mysql_db_session.commit()

    mysql_db_session.rollback()
    assert (
        mysql_db_session.query(Event)
        .filter_by(event_code=event_code)
        .count()
        == 1
    )
