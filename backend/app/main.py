
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.core.database import Base, engine
from app.routes.users import router as users_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create registered model tables before the application starts serving.
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="Event Ticket Booking System",
    description="Backend API for managing events and ticket bookings",
    version="1.0.0",
    lifespan=lifespan,
)
app.include_router(users_router)


@app.get("/")
def home():
    return {"message": "Event Ticket Booking API is running"}
