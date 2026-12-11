import re

from pwdlib import PasswordHash

from app.repositories.user import (
    DuplicateEmailError,
    create_user,
    email_exists,
)

_password_hasher = PasswordHash.recommended()
_EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_DUPLICATE_EMAIL_MESSAGE = "An account with this email already exists."


class RegistrationError(ValueError):
    """Raised when registration details conflict with account requirements."""


def register_user(
    name: str | None,
    email: str | None,
    password: str | None,
) -> dict[str, str]:
    """Validate registration details and return only the user's public fields."""
    if not isinstance(name, str) or not name.strip():
        raise RegistrationError("Name is required.")

    if not isinstance(email, str) or not _EMAIL_PATTERN.fullmatch(email.strip()):
        raise RegistrationError("A valid email address is required.")

    # Normalize addresses so differently cased input resolves to one account.
    normalized_email = email.strip().lower()
    if (
        not isinstance(password, str)
        or len(password) < 8
        or not any(character.isalpha() for character in password)
        or not any(character.isdigit() for character in password)
    ):
        raise RegistrationError(
            "Password must be at least 8 characters and contain letters and numbers."
        )

    if email_exists(normalized_email):
        raise RegistrationError(_DUPLICATE_EMAIL_MESSAGE)

    # The recommended password hasher uses a salted, deliberately slow hash.
    password_hash = _password_hasher.hash(password)
    try:
        # The unique constraint also catches duplicates inserted after the lookup.
        user = create_user(name.strip(), normalized_email, password_hash)
    except DuplicateEmailError as error:
        raise RegistrationError(_DUPLICATE_EMAIL_MESSAGE) from error

    return {"name": user.name, "email": user.email}
