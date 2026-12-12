from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from pwdlib import PasswordHash
from sqlalchemy import func, select

from app.core.database import get_db
from app.main import app
from app.models.user import User


def _unique_email():
    return f"user-{uuid4().hex}@example.com"


@pytest.fixture
def mysql_registration_client(mysql_db_session, monkeypatch):
    # Ensure registration requests and persistence assertions share the test session.
    def override_get_db():
        yield mysql_db_session

    monkeypatch.setitem(app.dependency_overrides, get_db, override_get_db)
    yield TestClient(app)


def _register(client, *, name="MySQL User", email=None, password="StrongPass123"):
    return client.post(
        "/users/register",
        json={
            "name": name,
            "email": email or _unique_email(),
            "password": password,
        },
    )


def test_mysql_registration_persists_user_and_returns_safe_details(
    mysql_db_session, mysql_registration_client
):
    email = _unique_email()
    password = "StrongPass123"

    response = _register(
        mysql_registration_client,
        email=email,
        password=password,
    )

    assert response.status_code == 201
    assert response.json() == {"name": "MySQL User", "email": email}
    assert "password" not in response.json()
    assert "hashed_password" not in response.json()
    assert password not in response.text
    stored_user = mysql_db_session.scalar(select(User).where(User.email == email))
    assert stored_user is not None
    assert stored_user.hashed_password != password
    assert stored_user.hashed_password not in response.text
    assert PasswordHash.recommended().verify(password, stored_user.hashed_password)


def test_mysql_duplicate_registration_leaves_only_the_original_user(
    mysql_db_session, mysql_registration_client
):
    email = _unique_email()

    first_response = _register(mysql_registration_client, email=email)
    duplicate_response = _register(mysql_registration_client, email=email)

    assert first_response.status_code == 201
    assert duplicate_response.status_code == 400
    assert (
        mysql_db_session.scalar(
            select(func.count()).select_from(User).where(User.email == email)
        )
        == 1
    )


@pytest.mark.parametrize(
    ("name", "email", "password"),
    [
        ("Invalid User", "invalid-email", "StrongPass123"),
        ("Invalid User", "user@example.com", "weak"),
        ("   ", "user@example.com", "StrongPass123"),
        ("Invalid User", "empty-password@example.com", ""),
    ],
)
def test_mysql_invalid_registration_creates_no_user(
    mysql_db_session,
    mysql_registration_client,
    name,
    email,
    password,
):
    response = _register(
        mysql_registration_client,
        name=name,
        email=email,
        password=password,
    )

    assert response.status_code == 400
    assert (
        mysql_db_session.scalar(
            select(func.count()).select_from(User).where(User.email == email)
        )
        == 0
    )
