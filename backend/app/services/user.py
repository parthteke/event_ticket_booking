import re

from pwdlib import PasswordHash
from sqlalchemy.orm import Session

from app.repositories.user import DuplicateEmailError, create_user

_password_hasher = PasswordHash.recommended()
_EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_DUPLICATE_EMAIL_MESSAGE = "An account with this email already exists."


class RegistrationError(ValueError):
    """Raised when registration details conflict with account requirements."""


def register_user(
    db: Session,
    name: str | None,
    email: str | None,
    password: str | None,
) -> dict[str, str]:
    """Validate registration details and return only the user's public fields."""
    if not isinstance(name, str) or not name.strip():
        raise RegistrationError("Name is required.")

    normalized_name = name.strip()
    if len(normalized_name) > 100:
        raise RegistrationError("Name must be 100 characters or fewer.")

    if not isinstance(email, str) or not _EMAIL_PATTERN.fullmatch(email.strip()):
        raise RegistrationError("A valid email address is required.")

    # Normalize addresses so differently cased input resolves to one account.
    normalized_email = email.strip().lower()
    if len(normalized_email) > 320:
        raise RegistrationError("Email must be 320 characters or fewer.")

    if (
        not isinstance(password, str)
        or len(password) < 8
        or not any(character.isalpha() for character in password)
        or not any(character.isdigit() for character in password)
    ):
        raise RegistrationError(
            "Password must be at least 8 characters and contain letters and numbers."
        )

    # The recommended password hasher uses a salted, deliberately slow hash.
    hashed_password = _password_hasher.hash(password)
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
