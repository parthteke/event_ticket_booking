from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_admin
from app.models.user import User
from app.repositories.event import DuplicateEventCodeError
from app.schemas.event import EventCreate, EventResponse
from app.services.event import persist_event

router = APIRouter(tags=["events"])


@router.post(
    "/api/events",
    response_model=EventResponse,
    status_code=status.HTTP_201_CREATED,
)
@router.post(
    "/events",
    response_model=EventResponse,
    status_code=status.HTTP_201_CREATED,
    include_in_schema=False,
)
def create_event(
    payload: EventCreate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
) -> EventResponse:
    try:
        event = persist_event(
            db=db,
            event_code=payload.event_code,
            name=payload.name,
            venue=payload.venue,
            category=payload.category,
            event_datetime=payload.event_datetime,
            ticket_price=payload.ticket_price,
            available_seats=payload.available_seats,
        )
    except DuplicateEventCodeError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An event with this event code already exists.",
        ) from error
    return EventResponse.model_validate(event)
