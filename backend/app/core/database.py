import os
from collections.abc import Generator
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.engine.url import make_url
from sqlalchemy.exc import ArgumentError, OperationalError
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker


# Load the backend-local .env independently of the process working directory.
load_dotenv(Path(__file__).resolve().parents[2] / ".env")

# Require an explicit URL so the app never silently connects to a local database.
DATABASE_URL = os.getenv("DATABASE_URL")
if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL must be set before starting the application.")

try:
    database_url = make_url(DATABASE_URL)
except (ArgumentError, TypeError, ValueError):
    raise RuntimeError("DATABASE_URL is invalid; check its format.") from None

if (
    database_url.get_backend_name() == "mysql"
    and database_url.drivername != "mysql+pymysql"
):
    raise RuntimeError("MySQL DATABASE_URL must use the mysql+pymysql dialect.")

if (
    database_url.get_backend_name() == "sqlite"
    and database_url.database in (None, "", ":memory:")
):
    raise RuntimeError("DATABASE_URL must point to a persistent database.")

engine_options = {"pool_pre_ping": True}
if database_url.get_backend_name() == "mysql":
    engine_options.update(
        pool_size=5,
        max_overflow=10,
        pool_timeout=30,
        pool_recycle=1800,
    )
elif database_url.get_backend_name() == "sqlite":
    # SQLite connections may be used across FastAPI worker threads in isolated tests.
    engine_options["connect_args"] = {"check_same_thread": False}

engine = create_engine(database_url, **engine_options)
SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    autocommit=False,
    expire_on_commit=False,
)


class Base(DeclarativeBase):
    pass


def verify_database_connection() -> None:
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except OperationalError:
        raise RuntimeError(
            "Database connection failed. Check the MySQL service and DATABASE_URL "
            "settings; credentials have been omitted."
        ) from None


def get_db() -> Generator[Session, None, None]:
    # Keep the request's session scoped to this dependency and close it afterward.
    with SessionLocal() as db:
        yield db
