from fastapi import APIRouter, HTTPException, status

from app.schemas.user import UserRegistration, UserResponse
from app.services.user import register_user

router = APIRouter(prefix="/users", tags=["users"])


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(registration: UserRegistration) -> UserResponse:
    try:
        return register_user(
            name=registration.name,
            email=registration.email,
            password=registration.password,
        )
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error),
        ) from error
