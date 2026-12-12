import re

from pwdlib import PasswordHash
from sqlalchemy.orm import Session

from app.models.user import User
from app.repositories.user import (
    DuplicateEmailError,
    create_user,
    get_user_by_email,
)

_password_hasher = PasswordHash.recommended()
_EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_DUPLICATE_EMAIL_MESSAGE = "An account with this email already exists."
_NAME_MAX_LENGTH = 100
_EMAIL_MAX_LENGTH = 320
_MIN_PASSWORD_LENGTH = 8


class RegistrationError(ValueError):
    """Raised when registration details conflict with account requirements."""


def authenticate_user(db: Session, email: str, password: str) -> User | None:
    normalized_email = email.strip().lower()
    user = get_user_by_email(db, normalized_email)
    if user is None or not _password_hasher.verify(password, user.hashed_password):
        return None
    return user


def _normalize_name(name: str | None) -> str:
    if not isinstance(name, str) or not name.strip():
        raise RegistrationError("Name is required.")

    normalized_name = name.strip()
    if len(normalized_name) > _NAME_MAX_LENGTH:
        raise RegistrationError("Name must be 100 characters or fewer.")
    return normalized_name


def _normalize_email(email: str | None) -> str:
    if not isinstance(email, str) or not _EMAIL_PATTERN.fullmatch(email.strip()):
        raise RegistrationError("A valid email address is required.")

    normalized_email = email.strip().lower()
    if len(normalized_email) > _EMAIL_MAX_LENGTH:
        raise RegistrationError("Email must be 320 characters or fewer.")
    return normalized_email


def _validate_password(password: str | None) -> str:
    if (
        not isinstance(password, str)
        or len(password) < _MIN_PASSWORD_LENGTH
        or not any(character.isalpha() for character in password)
        or not any(character.isdigit() for character in password)
    ):
        raise RegistrationError(
            "Password must be at least 8 characters and contain letters and numbers."
        )
    return password


def register_user(
    db: Session,
    name: str | None,
    email: str | None,
    password: str | None,
) -> dict[str, str]:
    """Validate registration details and return only the user's public fields."""
    normalized_name = _normalize_name(name)
    normalized_email = _normalize_email(email)
    validated_password = _validate_password(password)

    # The recommended password hasher adds a salt and uses deliberately slow hashing.
    hashed_password = _password_hasher.hash(validated_password)
    try:
        # The database constraint handles duplicates atomically, including races.
        with db.begin():
            create_user(
                db,
                normalized_name,
                normalized_email,
                hashed_password,
            )
    except DuplicateEmailError as error:
        raise RegistrationError(_DUPLICATE_EMAIL_MESSAGE) from error

    return {"name": normalized_name, "email": normalized_email}
