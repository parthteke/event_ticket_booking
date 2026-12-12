from uuid import uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError

from app.models.user import User
from app.routes import users
from app.schemas.user import UserRegistration
from app.services.user import RegistrationError, register_user


def _unique_email():
    return f"user-{uuid4().hex}@example.com"


def test_register_user_with_valid_details(db_session):
    """Valid details produce a result and persist the registered user."""
    name = "Parth"
    email = _unique_email()

    result = register_user(
        db_session,
        name=name,
        email=email,
        password="StrongPass123",
    )

    assert result["name"] == name
    assert result["email"] == email
    assert db_session.query(User).filter_by(email=email).one()


@pytest.mark.parametrize("name", [None, "", "   "])
def test_register_user_rejects_missing_or_invalid_name(db_session, name):
    """Missing, empty, or whitespace-only names are rejected."""
    with pytest.raises(ValueError):
        register_user(
            db_session,
            name=name,
            email=_unique_email(),
            password="StrongPass123",
        )


@pytest.mark.parametrize("email", ["not-an-email", "user@"])
def test_register_user_rejects_invalid_email(db_session, email):
    """Malformed email addresses are rejected."""
    with pytest.raises(ValueError):
        register_user(
            db_session,
            name="Parth",
            email=email,
            password="StrongPass123",
        )


def test_register_user_rejects_empty_password(db_session):
    """An empty password is rejected."""
    with pytest.raises(ValueError):
        register_user(
            db_session,
            name="Parth",
            email=_unique_email(),
            password="",
        )


def test_register_user_rejects_weak_password(db_session):
    """A password that does not meet the strength rules is rejected."""
    with pytest.raises(ValueError):
        register_user(
            db_session,
            name="Parth",
            email=_unique_email(),
            password="123",
        )


def test_register_user_rejects_duplicate_email(db_session):
    """An email already registered cannot be registered a second time."""
    email = _unique_email()
    register_user(
        db_session,
        name="Parth",
        email=email,
        password="StrongPass123",
    )

    with pytest.raises(ValueError):
        register_user(
            db_session,
            name="Another User",
            email=email,
            password="AnotherStrongPass123",
        )


def test_password_is_not_stored_in_plain_text(db_session):
    """The persisted password value is a hash, not the submitted password."""
    password = "StrongPass123"
    email = _unique_email()
    register_user(
        db_session,
        name="Parth",
        email=email,
        password=password,
    )

    stored_user = db_session.query(User).filter_by(email=email).one()

    assert stored_user.hashed_password
    assert stored_user.hashed_password != password
    assert stored_user.created_at is not None


def test_database_rejects_duplicate_email(db_session):
    """The database unique constraint rejects duplicates independent of service checks."""
    email = _unique_email()
    db_session.add(
        User(name="First User", email=email, hashed_password="first-hash")
    )
    db_session.commit()

    db_session.add(
        User(name="Second User", email=email, hashed_password="second-hash")
    )
    with pytest.raises(IntegrityError):
        db_session.commit()

    db_session.rollback()
    assert db_session.query(User).filter_by(email=email).count() == 1


def test_register_route_maps_registration_errors_to_bad_request(monkeypatch):
    def reject_registration(**kwargs):
        raise RegistrationError("A valid email address is required.")

    monkeypatch.setattr(users, "register_user", reject_registration)

    with pytest.raises(HTTPException) as error:
        users.register(
            UserRegistration(
                name="Parth",
                email="user@example.com",
                password="StrongPass123",
            )
        )

    assert error.value.status_code == 400
    assert error.value.detail == "A valid email address is required."


def test_register_route_does_not_convert_unexpected_value_errors(monkeypatch):
    def fail_unexpectedly(**kwargs):
        raise ValueError("Unexpected service failure.")

    monkeypatch.setattr(users, "register_user", fail_unexpectedly)

    with pytest.raises(ValueError, match="Unexpected service failure."):
        users.register(
            UserRegistration(
                name="Parth",
                email="user@example.com",
                password="StrongPass123",
            )
        )
