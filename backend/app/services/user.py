import re

from pwdlib import PasswordHash

from app.repositories.user import (
    DuplicateEmailError,
    create_user,
    email_exists,
)

_password_hasher = PasswordHash.recommended()
_EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def register_user(name: str | None, email: str, password: str) -> dict[str, str]:
    if not isinstance(name, str) or not name.strip():
        raise ValueError("Name is required.")

    if not isinstance(email, str) or not _EMAIL_PATTERN.fullmatch(email.strip()):
        raise ValueError("A valid email address is required.")

    normalized_email = email.strip().lower()
    if (
        not isinstance(password, str)
        or len(password) < 8
        or not any(character.isalpha() for character in password)
        or not any(character.isdigit() for character in password)
    ):
        raise ValueError(
            "Password must be at least 8 characters and contain letters and numbers."
        )

    if email_exists(normalized_email):
        raise ValueError("An account with this email already exists.")

    password_hash = _password_hasher.hash(password)
    try:
        user = create_user(name.strip(), normalized_email, password_hash)
    except DuplicateEmailError as error:
        raise ValueError("An account with this email already exists.") from error

    return {"name": user.name, "email": user.email}
