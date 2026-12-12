import secrets
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient
from jose import jwt
from sqlalchemy import select

from app.core.database import get_db
from app.core.security import create_access_token, decode_access_token, get_current_user
from app.main import app
from app.models.user import User


@pytest.fixture
def jwt_environment(monkeypatch):
    secret_key = secrets.token_urlsafe(32)
    monkeypatch.setenv("JWT_SECRET_KEY", secret_key)
    monkeypatch.setenv("JWT_ALGORITHM", "HS256")
    monkeypatch.setenv("JWT_ACCESS_TOKEN_EXPIRE_MINUTES", "30")
    return secret_key


@pytest.fixture
def mysql_auth_client(mysql_db_session, monkeypatch, jwt_environment):
    def override_get_db():
        yield mysql_db_session

    monkeypatch.setitem(app.dependency_overrides, get_db, override_get_db)
    return TestClient(app)


@pytest.fixture
def mysql_protected_client(mysql_db_session, jwt_environment):
    test_app = FastAPI()

    def override_get_db():
        yield mysql_db_session

    test_app.dependency_overrides[get_db] = override_get_db

    @test_app.get("/protected-test-route")
    def protected_test_route(current_user: User = Depends(get_current_user)):
        return {"id": current_user.id, "email": current_user.email}

    return TestClient(test_app)


def _unique_email():
    return f"user-{uuid4().hex}@example.com"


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
        "/api/auth/login",
        json={"email": email, "password": password},
    )

    assert response.status_code == 200


def test_successful_login_returns_access_token(mysql_auth_client):
    email = _unique_email()
    _register_user(mysql_auth_client, email)

    response = mysql_auth_client.post(
        "/api/auth/login",
        json={"email": email, "password": "StrongPass123"},
    )

    assert response.status_code == 200
    assert response.json()["access_token"]


def test_successful_login_returns_bearer_token_type(mysql_auth_client):
    email = _unique_email()
    _register_user(mysql_auth_client, email)

    response = mysql_auth_client.post(
        "/api/auth/login",
        json={"email": email, "password": "StrongPass123"},
    )

    assert response.status_code == 200
    assert response.json()["token_type"] == "bearer"


def test_login_with_incorrect_password_is_rejected(mysql_auth_client):
    email = _unique_email()
    _register_user(mysql_auth_client, email)

    response = mysql_auth_client.post(
        "/api/auth/login",
        json={"email": email, "password": "WrongPass456"},
    )

    assert response.status_code == 401


def test_login_with_unregistered_email_is_rejected(mysql_auth_client):
    response = mysql_auth_client.post(
        "/api/auth/login",
        json={"email": _unique_email(), "password": "StrongPass123"},
    )

    assert response.status_code == 401


def test_login_without_email_is_rejected(mysql_auth_client):
    response = mysql_auth_client.post(
        "/api/auth/login",
        json={"password": "StrongPass123"},
    )

    assert response.status_code == 422


def test_login_without_password_is_rejected(mysql_auth_client):
    response = mysql_auth_client.post(
        "/api/auth/login",
        json={"email": _unique_email()},
    )

    assert response.status_code == 422


def test_login_token_can_be_decoded_and_verified(mysql_auth_client, jwt_environment):
    email = _unique_email()
    _register_user(mysql_auth_client, email)
    response = mysql_auth_client.post(
        "/api/auth/login",
        json={"email": email, "password": "StrongPass123"},
    )

    assert response.status_code == 200
    token = response.json()["access_token"]
    claims = jwt.decode(token, jwt_environment, algorithms=["HS256"])
    assert decode_access_token(token) == claims


def test_login_token_subject_identifies_registered_user(
    mysql_db_session, mysql_auth_client, jwt_environment
):
    email = _unique_email()
    _register_user(mysql_auth_client, email)
    user = mysql_db_session.scalar(select(User).where(User.email == email))
    response = mysql_auth_client.post(
        "/api/auth/login",
        json={"email": email, "password": "StrongPass123"},
    )

    assert response.status_code == 200
    claims = jwt.decode(
        response.json()["access_token"],
        jwt_environment,
        algorithms=["HS256"],
    )
    assert claims["sub"] == str(user.id)


def test_login_token_contains_expiration_claim(mysql_auth_client, jwt_environment):
    email = _unique_email()
    _register_user(mysql_auth_client, email)
    response = mysql_auth_client.post(
        "/api/auth/login",
        json={"email": email, "password": "StrongPass123"},
    )

    assert response.status_code == 200
    claims = jwt.decode(
        response.json()["access_token"],
        jwt_environment,
        algorithms=["HS256"],
    )
    assert "exp" in claims


def test_expired_token_is_rejected(
    mysql_db_session, mysql_auth_client, mysql_protected_client
):
    email = _unique_email()
    _register_user(mysql_auth_client, email)
    user = mysql_db_session.scalar(select(User).where(User.email == email))
    expired_token = create_access_token(
        str(user.id),
        expires_delta=timedelta(seconds=-1),
    )

    response = mysql_protected_client.get(
        "/protected-test-route",
        headers={"Authorization": f"Bearer {expired_token}"},
    )

    assert response.status_code == 401


def test_tampered_token_is_rejected(mysql_auth_client, mysql_protected_client):
    email = _unique_email()
    _register_user(mysql_auth_client, email)
    login_response = mysql_auth_client.post(
        "/api/auth/login",
        json={"email": email, "password": "StrongPass123"},
    )
    token_parts = login_response.json()["access_token"].split(".")
    token_parts[2] = ("A" if token_parts[2][0] != "A" else "B") + token_parts[2][1:]

    response = mysql_protected_client.get(
        "/protected-test-route",
        headers={"Authorization": f"Bearer {'.'.join(token_parts)}"},
    )

    assert response.status_code == 401


def test_token_signed_with_incorrect_secret_is_rejected(
    mysql_db_session, mysql_auth_client, mysql_protected_client
):
    email = _unique_email()
    _register_user(mysql_auth_client, email)
    user = mysql_db_session.scalar(select(User).where(User.email == email))
    token = jwt.encode(
        {
            "sub": str(user.id),
            "exp": datetime.now(timezone.utc) + timedelta(minutes=5),
        },
        secrets.token_urlsafe(32),
        algorithm="HS256",
    )

    response = mysql_protected_client.get(
        "/protected-test-route",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 401


def test_protected_request_without_token_is_rejected(mysql_protected_client):
    response = mysql_protected_client.get("/protected-test-route")

    assert response.status_code == 401


def test_protected_request_with_invalid_token_is_rejected(mysql_protected_client):
    response = mysql_protected_client.get(
        "/protected-test-route",
        headers={"Authorization": "Bearer not-a-valid-token"},
    )

    assert response.status_code == 401


def test_protected_request_with_valid_token_identifies_user(
    mysql_db_session, mysql_auth_client, mysql_protected_client
):
    email = _unique_email()
    _register_user(mysql_auth_client, email)
    user = mysql_db_session.scalar(select(User).where(User.email == email))
    login_response = mysql_auth_client.post(
        "/api/auth/login",
        json={"email": email, "password": "StrongPass123"},
    )

    response = mysql_protected_client.get(
        "/protected-test-route",
        headers={
            "Authorization": f"Bearer {login_response.json()['access_token']}"
        },
    )

    assert response.status_code == 200
    assert response.json() == {"id": user.id, "email": email}
