# Import mapped classes here so Alembic registers each table for autogeneration.
from app.models.event import Event
from app.models.user import User

__all__ = ["Event", "User"]