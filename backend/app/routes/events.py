from datetime import datetime
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi import Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_admin, get_current_user
from app.models.user import User
from app.repositories.event import DuplicateEventCodeError
from app.schemas.event import EventCreate, EventResponse
from app.services.event import (
    EventSearchValidationError,
    get_upcoming_events,
    persist_event,
    search_event_records,
)

router = APIRouter(tags=["events"])


@router.get(
    "/api/events",
    response_model=list[EventResponse],
)
@router.get(
    "/events",
    response_model=list[EventResponse],
    include_in_schema=False,
)
def list_events(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[EventResponse]:
    events = get_upcoming_events(db)
    return [EventResponse.model_validate(event) for event in events]


@router.get(
    "/api/events/search",
    response_model=list[EventResponse],
)
@router.get(
    "/events/search",
    response_model=list[EventResponse],
    include_in_schema=False,
)
def search_events(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
    name: str | None = Query(default=None),
    venue: str | None = Query(default=None),
    category: str | None = Query(default=None),
    start_date: datetime | None = Query(default=None),
    end_date: datetime | None = Query(default=None),
    min_price: Decimal | None = Query(default=None, ge=0),
    max_price: Decimal | None = Query(default=None, ge=0),
) -> list[EventResponse]:
    try:
        events = search_event_records(
            db,
            name=name,
            venue=venue,
            category=category,
            start_date=start_date,
            end_date=end_date,
            min_price=min_price,
            max_price=max_price,
        )
    except EventSearchValidationError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error),
        ) from error
    return [EventResponse.model_validate(event) for event in events]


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
