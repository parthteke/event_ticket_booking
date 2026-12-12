from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.user import User


def get_user_by_email(db: Session, email: str) -> User | None:
    return db.scalar(select(User).where(User.email == email))


def get_user_by_id(db: Session, user_id: int) -> User | None:
    return db.get(User, user_id)


class DuplicateEmailError(Exception):
    """Raised when the database rejects a user with an already-used email."""


def _is_duplicate_email_error(error: IntegrityError) -> bool:
    original_error = error.orig
    error_arguments = getattr(original_error, "args", ())
    error_code = error_arguments[0] if error_arguments else None
    if error_code is None:
        error_code = getattr(original_error, "sqlstate", None)
    if error_code is None:
        error_code = getattr(original_error, "pgcode", None)

    message = str(original_error).casefold()
    if str(error_code) == "1062":
        return "uq_users_email" in message
    if str(error_code) == "23505":
        return "uq_users_email" in message or "users.email" in message

    # SQLite reports duplicate-key violations only in the exception text.
    return "unique constraint failed: users.email" in message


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
