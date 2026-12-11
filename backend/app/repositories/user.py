from sqlalchemy.exc import IntegrityError

from app.core.database import SessionLocal
from app.models.user import User


class DuplicateEmailError(Exception):
    """Raised when the database rejects a user with an already-used email."""

    pass


def email_exists(email: str) -> bool:
    with SessionLocal() as db:
        return db.query(User.id).filter(User.email == email).first() is not None


def create_user(name: str, email: str, password_hash: str) -> User:
    try:
        with SessionLocal() as db:
            user = User(name=name, email=email, password_hash=password_hash)
            db.add(user)
            db.commit()
            db.refresh(user)
            return user
    except IntegrityError as error:
        raise DuplicateEmailError(email) from error
