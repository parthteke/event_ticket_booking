from datetime import timedelta
from uuid import uuid4

import pytest
from pwdlib import PasswordHash
from sqlalchemy import UniqueConstraint
from sqlalchemy.exc import IntegrityError

from app.models.user import User


def _unique_email():
    return f"user-{uuid4().hex}@example.com"


def test_user_table_uses_innodb_and_database_email_constraint():
    assert User.__table__.dialect_options["mysql"]["engine"] == "InnoDB"
    assert any(
        isinstance(constraint, UniqueConstraint)
        and tuple(column.name for column in constraint.columns) == ("email",)
        for constraint in User.__table__.constraints
    )


def test_user_persists_to_mysql_test_database(mysql_db_session):
    email = _unique_email()
    user = User(
        name="Test User",
        email=email,
        hashed_password=PasswordHash.recommended().hash("StrongPass123"),
    )

    mysql_db_session.add(user)
    mysql_db_session.commit()

    mysql_db_session.expire(user)
    stored_user = mysql_db_session.get(User, user.id)
    assert stored_user is not None
    assert stored_user.name == "Test User"
    assert stored_user.email == email


def test_mysql_rejects_duplicate_user_email(mysql_db_session):
    email = _unique_email()
    mysql_db_session.add(
        User(name="First User", email=email, hashed_password="first-hash")
    )
    mysql_db_session.commit()

    mysql_db_session.add(
        User(name="Second User", email=email, hashed_password="second-hash")
    )
    with pytest.raises(IntegrityError):
        mysql_db_session.commit()

    mysql_db_session.rollback()


@pytest.mark.parametrize("required_field", ["name", "email", "hashed_password"])
def test_mysql_requires_user_fields(mysql_db_session, required_field):
    fields = {
        "name": "Required Field Test",
        "email": _unique_email(),
        "hashed_password": "stored-hash",
    }
    del fields[required_field]

    mysql_db_session.add(User(**fields))
    with pytest.raises(IntegrityError):
        mysql_db_session.commit()

    mysql_db_session.rollback()


def test_mysql_persists_only_the_password_hash(mysql_db_session):
    password = "StrongPass123"
    hashed_password = PasswordHash.recommended().hash(password)
    user = User(
        name="Password Test",
        email=_unique_email(),
        hashed_password=hashed_password,
    )

    mysql_db_session.add(user)
    mysql_db_session.commit()
    mysql_db_session.expire(user)
    stored_user = mysql_db_session.get(User, user.id)

    assert stored_user is not None
    assert stored_user.hashed_password == hashed_password
    assert stored_user.hashed_password != password


def test_mysql_created_at_is_utc(mysql_db_session):
    user = User(
        name="Timestamp Test",
        email=_unique_email(),
        hashed_password="stored-hash",
    )

    mysql_db_session.add(user)
    mysql_db_session.commit()
    mysql_db_session.expire(user)
    stored_user = mysql_db_session.get(User, user.id)

    assert stored_user is not None
    assert stored_user.created_at.tzinfo is not None
    assert stored_user.created_at.utcoffset() == timedelta(0)
