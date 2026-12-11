
from fastapi import FastAPI

app = FastAPI(
    title="Event Ticket Booking System",
    description="Backend API for managing events and ticket bookings",
    version="1.0.0"
)


@app.get("/")
def home():
    return {"message": "Event Ticket Booking API is running"}
