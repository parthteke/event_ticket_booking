
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.core.database import verify_database_connection
from app.routes.auth import router as auth_router
from app.routes.events import router as events_router
from app.routes.users import router as users_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    verify_database_connection()
    yield


# Apply schema changes with Alembic before starting the API.
app = FastAPI(
    title="Event Ticket Booking System",
    description="Backend API for managing events and ticket bookings",
    version="1.0.0",
    lifespan=lifespan,
)
app.include_router(users_router)
app.include_router(auth_router)
app.include_router(events_router)


@app.get("/")
def home():
    return {"message": "Event Ticket Booking API is running"}
