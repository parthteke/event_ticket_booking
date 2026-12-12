from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.user import User


class DuplicateEmailError(Exception):
    """Raised when the database rejects a user with an already-used email."""


def _is_duplicate_email_error(error: IntegrityError) -> bool:
    original_error = error.orig
    error_code = getattr(original_error, "args", (None,))[0]
    message = str(original_error).casefold()
    # Translate only the email key violation, not unrelated integrity failures.
    if error_code == 1062:
        return "uq_users_email" in message
    return "uq_users_email" in message or "users.email" in message


def create_user(db: Session, name: str, email: str, hashed_password: str) -> User:
    user = User(name=name, email=email, hashed_password=hashed_password)
    db.add(user)
    try:
        # Flush here so unique-key violations are raised within this transaction.
        db.flush()
    except IntegrityError as error:
        if _is_duplicate_email_error(error):
            raise DuplicateEmailError(email) from error
        raise
    return user
