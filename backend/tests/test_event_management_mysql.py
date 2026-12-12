from datetime import datetime, timedelta, timezone
from decimal import Decimal
from uuid import uuid4

import pytest
from pwdlib import PasswordHash
from sqlalchemy import inspect, text

from app.core.security import decode_access_token
from app.models.user import User
from test_authentication_mysql import jwt_environment, mysql_auth_client


def _unique_email():
    return f"event-user-{uuid4().hex}@example.com"


def _event_payload(**overrides):
    payload = {
        "event_code": f"EVT-{uuid4().hex}",
        "name": "Event Management Test",
        "venue": "Integration Test Hall",
        "category": "Music",
        "event_datetime": (
            datetime.now(timezone.utc) + timedelta(days=30)
        ).isoformat(),
        "ticket_price": "25.00",
        "available_seats": 40,
    }
    payload.update(overrides)
    return payload


@pytest.fixture
def tracked_event_codes(mysql_db_session):
    codes = set()
    yield codes

    inspector = inspect(mysql_db_session.get_bind())
    if not inspector.has_table("events"):
        return

    if inspector.has_table("bookings"):
        booking_columns = {
            column["name"] for column in inspector.get_columns("bookings")
        }
        if "event_id" in booking_columns:
            mysql_db_session.execute(
                text(
                    "DELETE FROM bookings WHERE event_id IN "
                    "(SELECT id FROM events WHERE event_code = :event_code)"
                ),
                [{"event_code": code} for code in codes],
            )

    for event_code in codes:
        mysql_db_session.execute(
            text("DELETE FROM events WHERE event_code = :event_code"),
            {"event_code": event_code},
        )
    mysql_db_session.commit()


def _authenticated_headers(client, mysql_db_session, role):
    email = _unique_email()
    password = "StrongPass123"
    user = User(
        name=f"Event {role.title()} User",
        email=email,
        hashed_password=PasswordHash.recommended().hash(password),
        role=role,
    )
    mysql_db_session.add(user)
    mysql_db_session.commit()

    response = client.post(
        "/api/auth/login",
        json={"email": email, "password": password},
    )
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def _create_event(client, headers, tracked_event_codes, payload=None):
    payload = payload or _event_payload()
    tracked_event_codes.add(payload["event_code"])
    response = client.post("/events", json=payload, headers=headers)
    assert response.status_code == 201
    return response


def _event_row(mysql_db_session, event_code):
    return mysql_db_session.execute(
        text("SELECT * FROM events WHERE event_code = :event_code"),
        {"event_code": event_code},
    ).mappings().one_or_none()


def test_admin_can_create_event(
    mysql_auth_client,
    mysql_db_session,
    tracked_event_codes,
    jwt_environment,
):
    headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "admin")
    payload = _event_payload()
    tracked_event_codes.add(payload["event_code"])

    response = mysql_auth_client.post("/events", json=payload, headers=headers)

    assert response.status_code == 201
    assert response.json()["event_code"] == payload["event_code"]
    assert _event_row(mysql_db_session, payload["event_code"]) is not None


def test_unauthenticated_user_cannot_create_event(
    mysql_auth_client,
    mysql_db_session,
    tracked_event_codes,
):
    payload = _event_payload()
    tracked_event_codes.add(payload["event_code"])

    response = mysql_auth_client.post("/events", json=payload)

    assert response.status_code == 401
    assert _event_row(mysql_db_session, payload["event_code"]) is None


def test_normal_user_cannot_create_event(
    mysql_auth_client,
    mysql_db_session,
    tracked_event_codes,
    jwt_environment,
):
    headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "user")
    payload = _event_payload()
    tracked_event_codes.add(payload["event_code"])

    response = mysql_auth_client.post("/events", json=payload, headers=headers)

    assert response.status_code == 403
    assert _event_row(mysql_db_session, payload["event_code"]) is None


def test_duplicate_event_code_is_rejected(
    mysql_auth_client,
    mysql_db_session,
    tracked_event_codes,
    jwt_environment,
):
    headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "admin")
    payload = _event_payload()
    _create_event(mysql_auth_client, headers, tracked_event_codes, payload)

    response = mysql_auth_client.post("/events", json=payload, headers=headers)

    assert response.status_code in (400, 409)
    assert (
        mysql_db_session.execute(
            text("SELECT COUNT(*) FROM events WHERE event_code = :event_code"),
            {"event_code": payload["event_code"]},
        ).scalar_one()
        == 1
    )


@pytest.mark.parametrize(
    "invalid_values",
    [
        {"name": ""},
        {"name": "   "},
        {"venue": ""},
        {"venue": "   "},
        {"category": "__invalid_category__"},
        {"event_datetime": "not-a-date-time"},
        {"ticket_price": "-0.01"},
        {"available_seats": -1},
    ],
)
def test_invalid_event_creation_is_rejected_without_database_record(
    mysql_auth_client,
    mysql_db_session,
    tracked_event_codes,
    jwt_environment,
    invalid_values,
):
    headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "admin")
    payload = _event_payload(**invalid_values)
    tracked_event_codes.add(payload["event_code"])

    response = mysql_auth_client.post("/events", json=payload, headers=headers)

    assert response.status_code in (400, 422)
    assert _event_row(mysql_db_session, payload["event_code"]) is None


def test_authenticated_user_can_list_upcoming_events(
    mysql_auth_client,
    mysql_db_session,
    tracked_event_codes,
    jwt_environment,
):
    admin_headers = _authenticated_headers(
        mysql_auth_client, mysql_db_session, "admin"
    )
    payload = _event_payload()
    _create_event(mysql_auth_client, admin_headers, tracked_event_codes, payload)
    headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "user")

    response = mysql_auth_client.get("/events", headers=headers)

    assert response.status_code == 200
    assert any(item["event_code"] == payload["event_code"] for item in response.json())


def test_event_listing_excludes_past_events(
    mysql_auth_client,
    mysql_db_session,
    tracked_event_codes,
    jwt_environment,
):
    admin_headers = _authenticated_headers(
        mysql_auth_client, mysql_db_session, "admin"
    )
    past_payload = _event_payload(
        event_datetime=(datetime.now(timezone.utc) - timedelta(days=2)).isoformat()
    )
    _create_event(mysql_auth_client, admin_headers, tracked_event_codes, past_payload)
    user_headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "user")

    response = mysql_auth_client.get("/events", headers=user_headers)

    assert response.status_code == 200
    assert all(
        item["event_code"] != past_payload["event_code"]
        for item in response.json()
    )


def test_event_listing_returns_empty_result_when_no_events_match(
    mysql_auth_client,
    mysql_db_session,
    jwt_environment,
):
    headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "user")

    response = mysql_auth_client.get(
        "/events/search",
        params={"name": f"no-match-{uuid4().hex}"},
        headers=headers,
    )

    assert response.status_code == 200
    assert response.json() == []


def test_unauthenticated_user_cannot_list_events(mysql_auth_client):
    response = mysql_auth_client.get("/events")

    assert response.status_code == 401


@pytest.mark.parametrize(
    ("search_params", "matching_values"),
    [
        ({"name": "Jazz Night"}, {"name": "Jazz Night Live"}),
        ({"venue": "Riverside"}, {"venue": "Riverside Pavilion"}),
        ({"category": "Music"}, {"category": "Music"}),
        (
            {
                "start_date": "2035-04-01T00:00:00+00:00",
                "end_date": "2035-04-30T23:59:59+00:00",
            },
            {"event_datetime": "2035-04-15T18:00:00+00:00"},
        ),
        ({"min_price": "30.00"}, {"ticket_price": "35.00"}),
        ({"max_price": "40.00"}, {"ticket_price": "35.00"}),
    ],
)
def test_event_search_supports_individual_filters(
    mysql_auth_client,
    mysql_db_session,
    tracked_event_codes,
    jwt_environment,
    search_params,
    matching_values,
):
    headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "admin")
    payload = _event_payload(**matching_values)
    _create_event(mysql_auth_client, headers, tracked_event_codes, payload)
    user_headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "user")

    response = mysql_auth_client.get(
        "/events/search",
        params=search_params,
        headers=user_headers,
    )

    assert response.status_code == 200
    assert any(item["event_code"] == payload["event_code"] for item in response.json())


def test_combined_event_search_filters_all_match(
    mysql_auth_client,
    mysql_db_session,
    tracked_event_codes,
    jwt_environment,
):
    admin_headers = _authenticated_headers(
        mysql_auth_client, mysql_db_session, "admin"
    )
    payload = _event_payload(
        name="Combined Filter Conference",
        venue="Central Convention Hall",
        category="Music",
        event_datetime="2035-04-15T18:00:00+00:00",
        ticket_price="35.00",
    )
    _create_event(mysql_auth_client, admin_headers, tracked_event_codes, payload)
    user_headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "user")

    response = mysql_auth_client.get(
        "/events/search",
        params={
            "name": "Combined Filter",
            "venue": "Central",
            "category": "Music",
            "start_date": "2035-04-01T00:00:00+00:00",
            "end_date": "2035-04-30T23:59:59+00:00",
            "min_price": "30.00",
            "max_price": "40.00",
        },
        headers=user_headers,
    )

    assert response.status_code == 200
    assert [item["event_code"] for item in response.json()] == [
        payload["event_code"]
    ]


def test_event_search_rejects_invalid_date_range(mysql_auth_client, mysql_db_session):
    headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "user")

    response = mysql_auth_client.get(
        "/events/search",
        params={
            "start_date": "2035-05-01T00:00:00+00:00",
            "end_date": "2035-04-01T00:00:00+00:00",
        },
        headers=headers,
    )

    assert response.status_code in (400, 422)


def test_event_search_rejects_invalid_price_range(mysql_auth_client, mysql_db_session):
    headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "user")

    response = mysql_auth_client.get(
        "/events/search",
        params={"min_price": "50.00", "max_price": "10.00"},
        headers=headers,
    )

    assert response.status_code in (400, 422)


def test_admin_can_update_event(
    mysql_auth_client,
    mysql_db_session,
    tracked_event_codes,
    jwt_environment,
):
    headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "admin")
    payload = _event_payload()
    _create_event(mysql_auth_client, headers, tracked_event_codes, payload)
    updated_payload = dict(payload, name="Updated Event Name", venue="Updated Venue")

    response = mysql_auth_client.put(
        f"/events/{payload['event_code']}",
        json=updated_payload,
        headers=headers,
    )

    assert response.status_code == 200
    assert response.json()["name"] == "Updated Event Name"
    stored_event = _event_row(mysql_db_session, payload["event_code"])
    assert stored_event is not None
    assert stored_event["name"] == "Updated Event Name"
    assert stored_event["venue"] == "Updated Venue"


def test_normal_user_cannot_update_event(
    mysql_auth_client,
    mysql_db_session,
    tracked_event_codes,
    jwt_environment,
):
    admin_headers = _authenticated_headers(
        mysql_auth_client, mysql_db_session, "admin"
    )
    payload = _event_payload()
    _create_event(mysql_auth_client, admin_headers, tracked_event_codes, payload)
    user_headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "user")

    response = mysql_auth_client.put(
        f"/events/{payload['event_code']}",
        json=dict(payload, name="Unauthorized Update"),
        headers=user_headers,
    )

    assert response.status_code == 403
    assert _event_row(mysql_db_session, payload["event_code"])["name"] == payload["name"]


def test_unauthenticated_user_cannot_update_event(mysql_auth_client):
    response = mysql_auth_client.put(
        f"/events/{uuid4().hex}",
        json=_event_payload(name="Unauthenticated Update"),
    )

    assert response.status_code == 401


def test_update_to_existing_event_code_is_rejected(
    mysql_auth_client,
    mysql_db_session,
    tracked_event_codes,
    jwt_environment,
):
    headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "admin")
    first = _event_payload()
    second = _event_payload()
    _create_event(mysql_auth_client, headers, tracked_event_codes, first)
    _create_event(mysql_auth_client, headers, tracked_event_codes, second)

    response = mysql_auth_client.put(
        f"/events/{first['event_code']}",
        json=dict(first, event_code=second["event_code"]),
        headers=headers,
    )

    assert response.status_code in (400, 409)
    assert _event_row(mysql_db_session, first["event_code"])["name"] == first["name"]
    assert _event_row(mysql_db_session, second["event_code"])["name"] == second["name"]


def test_update_with_invalid_data_is_rejected_without_corrupting_event(
    mysql_auth_client,
    mysql_db_session,
    tracked_event_codes,
    jwt_environment,
):
    headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "admin")
    payload = _event_payload()
    _create_event(mysql_auth_client, headers, tracked_event_codes, payload)

    response = mysql_auth_client.put(
        f"/events/{payload['event_code']}",
        json=dict(payload, ticket_price="-5.00", name=""),
        headers=headers,
    )

    assert response.status_code in (400, 422)
    stored_event = _event_row(mysql_db_session, payload["event_code"])
    assert stored_event is not None
    assert stored_event["name"] == payload["name"]
    assert Decimal(str(stored_event["ticket_price"])) == Decimal("25.00")


def test_admin_can_update_event_by_id_and_retain_event_code(
    mysql_auth_client,
    mysql_db_session,
    tracked_event_codes,
    jwt_environment,
):
    headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "admin")
    payload = _event_payload()
    created = _create_event(mysql_auth_client, headers, tracked_event_codes, payload)
    updated_payload = dict(payload, name="Updated Event Name", venue="Updated Venue")

    response = mysql_auth_client.put(
        f"/api/events/{created.json()['id']}",
        json=updated_payload,
        headers=headers,
    )

    assert response.status_code == 200
    assert response.json()["event_code"] == payload["event_code"]
    assert response.json()["name"] == "Updated Event Name"
    stored_event = _event_row(mysql_db_session, payload["event_code"])
    assert stored_event is not None
    assert stored_event["venue"] == "Updated Venue"


def test_update_event_by_id_rejects_another_events_event_code(
    mysql_auth_client,
    mysql_db_session,
    tracked_event_codes,
    jwt_environment,
):
    headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "admin")
    first = _event_payload()
    second = _event_payload()
    first_event = _create_event(mysql_auth_client, headers, tracked_event_codes, first)
    _create_event(mysql_auth_client, headers, tracked_event_codes, second)

    response = mysql_auth_client.put(
        f"/api/events/{first_event.json()['id']}",
        json=dict(first, event_code=second["event_code"], name="Should Not Persist"),
        headers=headers,
    )

    assert response.status_code == 409
    stored_event = _event_row(mysql_db_session, first["event_code"])
    assert stored_event is not None
    assert stored_event["name"] == first["name"]


def test_update_event_by_id_returns_not_found(
    mysql_auth_client,
    mysql_db_session,
    jwt_environment,
):
    headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "admin")

    response = mysql_auth_client.put(
        "/api/events/2147483647",
        json=_event_payload(),
        headers=headers,
    )

    assert response.status_code == 404


def test_update_event_by_id_requires_admin_access(
    mysql_auth_client,
    mysql_db_session,
    tracked_event_codes,
    jwt_environment,
):
    admin_headers = _authenticated_headers(
        mysql_auth_client, mysql_db_session, "admin"
    )
    payload = _event_payload()
    created = _create_event(
        mysql_auth_client,
        admin_headers,
        tracked_event_codes,
        payload,
    )
    user_headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "user")

    response = mysql_auth_client.put(
        f"/api/events/{created.json()['id']}",
        json=dict(payload, name="Unauthorized Update"),
        headers=user_headers,
    )

    assert response.status_code == 403
    stored_event = _event_row(mysql_db_session, payload["event_code"])
    assert stored_event is not None
    assert stored_event["name"] == payload["name"]


def test_admin_can_delete_event(
    mysql_auth_client,
    mysql_db_session,
    tracked_event_codes,
    jwt_environment,
):
    headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "admin")
    payload = _event_payload()
    _create_event(mysql_auth_client, headers, tracked_event_codes, payload)

    response = mysql_auth_client.delete(
        f"/events/{payload['event_code']}",
        headers=headers,
    )

    assert response.status_code in (200, 204)
    assert _event_row(mysql_db_session, payload["event_code"]) is None


def test_normal_user_cannot_delete_event(
    mysql_auth_client,
    mysql_db_session,
    tracked_event_codes,
    jwt_environment,
):
    admin_headers = _authenticated_headers(
        mysql_auth_client, mysql_db_session, "admin"
    )
    payload = _event_payload()
    _create_event(mysql_auth_client, admin_headers, tracked_event_codes, payload)
    user_headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "user")

    response = mysql_auth_client.delete(
        f"/events/{payload['event_code']}",
        headers=user_headers,
    )

    assert response.status_code == 403
    assert _event_row(mysql_db_session, payload["event_code"]) is not None


def test_unauthenticated_user_cannot_delete_event(mysql_auth_client):
    response = mysql_auth_client.delete(f"/events/{uuid4().hex}")

    assert response.status_code == 401


def test_deleting_unknown_event_returns_not_found(
    mysql_auth_client,
    mysql_db_session,
    jwt_environment,
):
    headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "admin")

    response = mysql_auth_client.delete(
        f"/events/{uuid4().hex}",
        headers=headers,
    )

    assert response.status_code == 404


def test_event_with_existing_booking_cannot_be_deleted(
    mysql_auth_client,
    mysql_db_session,
    tracked_event_codes,
    jwt_environment,
):
    from app.models.booking import Booking
    from app.models.event import Event

    admin_headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "admin")
    event_payload = _event_payload()
    _create_event(mysql_auth_client, admin_headers, tracked_event_codes, event_payload)
    event = (
        mysql_db_session.query(Event)
        .filter_by(event_code=event_payload["event_code"])
        .one()
    )
    user_headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "user")
    token = user_headers["Authorization"].split(" ", 1)[1]
    user_id = int(decode_access_token(token)["sub"])
    booking = Booking(event_id=event.id, user_id=user_id, quantity=1)
    mysql_db_session.add(booking)
    mysql_db_session.commit()

    response = mysql_auth_client.delete(
        f"/events/{event_payload['event_code']}",
        headers=admin_headers,
    )

    assert response.status_code in (400, 409)
    mysql_db_session.expire_all()
    assert mysql_db_session.get(Event, event.id) is not None
    assert mysql_db_session.get(Booking, booking.id) is not None


def test_admin_can_delete_event_by_id(
    mysql_auth_client,
    mysql_db_session,
    tracked_event_codes,
    jwt_environment,
):
    headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "admin")
    payload = _event_payload()
    created = _create_event(mysql_auth_client, headers, tracked_event_codes, payload)

    response = mysql_auth_client.delete(
        f"/api/events/{created.json()['id']}",
        headers=headers,
    )

    assert response.status_code == 204
    assert _event_row(mysql_db_session, payload["event_code"]) is None


def test_delete_event_by_id_returns_not_found(
    mysql_auth_client,
    mysql_db_session,
    jwt_environment,
):
    headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "admin")

    response = mysql_auth_client.delete(
        "/api/events/2147483647",
        headers=headers,
    )

    assert response.status_code == 404


def test_delete_event_by_id_requires_admin_access(
    mysql_auth_client,
    mysql_db_session,
    tracked_event_codes,
    jwt_environment,
):
    admin_headers = _authenticated_headers(
        mysql_auth_client, mysql_db_session, "admin"
    )
    payload = _event_payload()
    created = _create_event(
        mysql_auth_client,
        admin_headers,
        tracked_event_codes,
        payload,
    )
    user_headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "user")

    response = mysql_auth_client.delete(
        f"/api/events/{created.json()['id']}",
        headers=user_headers,
    )

    assert response.status_code == 403
    assert _event_row(mysql_db_session, payload["event_code"]) is not None


def test_admin_can_add_positive_whole_number_of_seats(
    mysql_auth_client,
    mysql_db_session,
    tracked_event_codes,
    jwt_environment,
):
    headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "admin")
    payload = _event_payload(available_seats=10)
    _create_event(mysql_auth_client, headers, tracked_event_codes, payload)

    response = mysql_auth_client.post(
        f"/events/{payload['event_code']}/seats",
        json={"quantity": 5},
        headers=headers,
    )

    assert response.status_code == 200
    assert response.json()["available_seats"] == 15
    assert _event_row(mysql_db_session, payload["event_code"])["available_seats"] == 15


@pytest.mark.parametrize("quantity", [0, -1, 1.5])
def test_invalid_seat_quantity_is_rejected_without_changing_available_seats(
    mysql_auth_client,
    mysql_db_session,
    tracked_event_codes,
    jwt_environment,
    quantity,
):
    headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "admin")
    payload = _event_payload(available_seats=10)
    _create_event(mysql_auth_client, headers, tracked_event_codes, payload)

    response = mysql_auth_client.post(
        f"/events/{payload['event_code']}/seats",
        json={"quantity": quantity},
        headers=headers,
    )

    assert response.status_code in (400, 422)
    assert _event_row(mysql_db_session, payload["event_code"])["available_seats"] == 10


def test_normal_user_cannot_add_seats(
    mysql_auth_client,
    mysql_db_session,
    tracked_event_codes,
    jwt_environment,
):
    admin_headers = _authenticated_headers(
        mysql_auth_client, mysql_db_session, "admin"
    )
    payload = _event_payload(available_seats=10)
    _create_event(mysql_auth_client, admin_headers, tracked_event_codes, payload)
    user_headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "user")

    response = mysql_auth_client.post(
        f"/events/{payload['event_code']}/seats",
        json={"quantity": 5},
        headers=user_headers,
    )

    assert response.status_code == 403
    assert _event_row(mysql_db_session, payload["event_code"])["available_seats"] == 10


def test_unauthenticated_user_cannot_add_seats(mysql_auth_client):
    response = mysql_auth_client.post(
        f"/events/{uuid4().hex}/seats",
        json={"quantity": 5},
    )

    assert response.status_code == 401


def test_admin_can_add_seats_by_id(
    mysql_auth_client,
    mysql_db_session,
    tracked_event_codes,
    jwt_environment,
):
    headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "admin")
    payload = _event_payload(available_seats=10)
    created = _create_event(mysql_auth_client, headers, tracked_event_codes, payload)

    response = mysql_auth_client.post(
        f"/api/events/{created.json()['id']}/add-seats",
        json={"seats": 50},
        headers=headers,
    )

    assert response.status_code == 200
    assert response.json()["available_seats"] == 60
    assert _event_row(mysql_db_session, payload["event_code"])["available_seats"] == 60


@pytest.mark.parametrize("seats", [0, -1, 1.5, True])
def test_invalid_add_seats_by_id_does_not_change_seat_count(
    mysql_auth_client,
    mysql_db_session,
    tracked_event_codes,
    jwt_environment,
    seats,
):
    headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "admin")
    payload = _event_payload(available_seats=10)
    created = _create_event(mysql_auth_client, headers, tracked_event_codes, payload)

    response = mysql_auth_client.post(
        f"/api/events/{created.json()['id']}/add-seats",
        json={"seats": seats},
        headers=headers,
    )

    assert response.status_code == 422
    assert _event_row(mysql_db_session, payload["event_code"])["available_seats"] == 10


def test_add_seats_by_id_returns_not_found(
    mysql_auth_client,
    mysql_db_session,
    jwt_environment,
):
    headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "admin")

    response = mysql_auth_client.post(
        "/api/events/2147483647/add-seats",
        json={"seats": 50},
        headers=headers,
    )

    assert response.status_code == 404


def test_add_seats_by_id_requires_admin_access(
    mysql_auth_client,
    mysql_db_session,
    tracked_event_codes,
    jwt_environment,
):
    admin_headers = _authenticated_headers(
        mysql_auth_client, mysql_db_session, "admin"
    )
    payload = _event_payload(available_seats=10)
    created = _create_event(
        mysql_auth_client,
        admin_headers,
        tracked_event_codes,
        payload,
    )
    user_headers = _authenticated_headers(mysql_auth_client, mysql_db_session, "user")

    response = mysql_auth_client.post(
        f"/api/events/{created.json()['id']}/add-seats",
        json={"seats": 50},
        headers=user_headers,
    )

    assert response.status_code == 403
    assert _event_row(mysql_db_session, payload["event_code"])["available_seats"] == 10


def test_unauthenticated_user_cannot_add_seats_by_id(mysql_auth_client):
    response = mysql_auth_client.post(
        "/api/events/2147483647/add-seats",
        json={"seats": 50},
    )

    assert response.status_code == 401
