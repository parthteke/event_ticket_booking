import os
from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.user import User
from app.repositories.user import get_user_by_id

_SUPPORTED_ALGORITHMS = {"HS256", "HS384", "HS512"}
_bearer_scheme = HTTPBearer(auto_error=False)


def authentication_error(detail: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def _jwt_settings() -> tuple[str, str, int]:
    secret_key = os.getenv("JWT_SECRET_KEY", "").strip()
    if len(secret_key.encode("utf-8")) < 32:
        raise RuntimeError("JWT_SECRET_KEY must contain at least 32 bytes.")

    algorithm = os.getenv("JWT_ALGORITHM", "HS256").strip()
    if algorithm not in _SUPPORTED_ALGORITHMS:
        raise RuntimeError("JWT_ALGORITHM must be HS256, HS384, or HS512.")

    try:
        expires_minutes = int(os.getenv("JWT_ACCESS_TOKEN_EXPIRE_MINUTES", "30"))
    except ValueError as error:
        raise RuntimeError(
            "JWT_ACCESS_TOKEN_EXPIRE_MINUTES must be a positive integer."
        ) from error
    if expires_minutes <= 0:
        raise RuntimeError(
            "JWT_ACCESS_TOKEN_EXPIRE_MINUTES must be a positive integer."
        )

    return secret_key, algorithm, expires_minutes


def create_access_token(
    subject: str,
    expires_delta: timedelta | None = None,
) -> str:
    secret_key, algorithm, expires_minutes = _jwt_settings()
    expires_at = datetime.now(timezone.utc) + (
        expires_delta
        if expires_delta is not None
        else timedelta(minutes=expires_minutes)
    )
    return jwt.encode(
        {"sub": subject, "exp": expires_at},
        secret_key,
        algorithm=algorithm,
    )


def decode_access_token(token: str) -> dict[str, Any]:
    secret_key, algorithm, _ = _jwt_settings()
    claims = jwt.decode(token, secret_key, algorithms=[algorithm])
    if "exp" not in claims:
        raise JWTError("Token is missing its expiration claim.")
    return claims


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None:
        raise authentication_error("Could not validate credentials.")

    try:
        claims = decode_access_token(credentials.credentials)
        subject = claims.get("sub")
        if not isinstance(subject, str):
            raise JWTError("Token subject must be a string.")
        user_id = int(subject)
    except (JWTError, ValueError):
        raise authentication_error("Could not validate credentials.") from None

    user = get_user_by_id(db, user_id)
    if user is None:
        raise authentication_error("Could not validate credentials.")
    return user


def get_current_admin(
    current_user: User = Depends(get_current_user),
) -> User:
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator access is required.",
        )
    return current_user
