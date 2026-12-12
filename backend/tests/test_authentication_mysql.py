from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.core.database import get_db
from app.main import app


def _unique_email():
    return f"user-{uuid4().hex}@example.com"


@pytest.fixture
def mysql_auth_client(mysql_db_session, monkeypatch):
    def override_get_db():
        yield mysql_db_session

    monkeypatch.setitem(app.dependency_overrides, get_db, override_get_db)
    return TestClient(app)


def _register_user(client, email, password="StrongPass123"):
    response = client.post(
        "/users/register",
        json={
            "name": "Authentication User",
            "email": email,
            "password": password,
        },
    )
    assert response.status_code == 201


def test_login_with_registered_email_and_correct_password_succeeds(
    mysql_auth_client,
):
    email = _unique_email()
    password = "StrongPass123"
    _register_user(mysql_auth_client, email, password)

    response = mysql_auth_client.post(
        "/users/login",
        json={"email": email, "password": password},
    )

    assert response.status_code == 200


def test_successful_login_returns_access_token(mysql_auth_client):
    email = _unique_email()
    _register_user(mysql_auth_client, email)

    response = mysql_auth_client.post(
        "/users/login",
        json={"email": email, "password": "StrongPass123"},
    )

    assert response.status_code == 200
    assert response.json()["access_token"]


def test_successful_login_returns_bearer_token_type(mysql_auth_client):
    email = _unique_email()
    _register_user(mysql_auth_client, email)

    response = mysql_auth_client.post(
        "/users/login",
        json={"email": email, "password": "StrongPass123"},
    )

    assert response.status_code == 200
    assert response.json()["token_type"] == "bearer"


def test_login_with_incorrect_password_is_rejected(mysql_auth_client):
    email = _unique_email()
    _register_user(mysql_auth_client, email)

    response = mysql_auth_client.post(
        "/users/login",
        json={"email": email, "password": "WrongPass456"},
    )

    assert response.status_code == 401


def test_login_with_unregistered_email_is_rejected(mysql_auth_client):
    response = mysql_auth_client.post(
        "/users/login",
        json={"email": _unique_email(), "password": "StrongPass123"},
    )

    assert response.status_code == 401


def test_login_without_email_is_rejected(mysql_auth_client):
    response = mysql_auth_client.post(
        "/users/login",
        json={"password": "StrongPass123"},
    )

    assert response.status_code == 422


def test_login_without_password_is_rejected(mysql_auth_client):
    response = mysql_auth_client.post(
        "/users/login",
        json={"email": _unique_email()},
    )

    assert response.status_code == 422
