from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import authentication_error, create_access_token
from app.schemas.auth import LoginRequest, TokenResponse
from app.services.user import authenticate_user

router = APIRouter(prefix="/api/auth", tags=["authentication"])


@router.post("/login", response_model=TokenResponse)
def login(
    credentials: LoginRequest,
    db: Session = Depends(get_db),
) -> TokenResponse:
    user = authenticate_user(
        db=db,
        email=credentials.email,
        password=credentials.password,
    )
    if user is None:
        raise authentication_error("Incorrect email or password.")

    return TokenResponse(
        access_token=create_access_token(subject=str(user.id)),
        token_type="bearer",
    )
