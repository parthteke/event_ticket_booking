import pytest
from sqlalchemy import create_engine
from sqlalchemy.engine import URL
from sqlalchemy.orm import sessionmaker

from app.core.database import Base
from app.repositories import user as user_repository


@pytest.fixture
def db_session(tmp_path, monkeypatch):
    database_path = tmp_path / "registration-tests.db"
    test_engine = create_engine(
        URL.create("sqlite", database=str(database_path)),
        connect_args={"check_same_thread": False},
    )
    test_session_local = sessionmaker(
        bind=test_engine,
        autoflush=False,
        autocommit=False,
    )
    Base.metadata.create_all(bind=test_engine)
    # Route repository writes to this test's isolated file-backed database.
    monkeypatch.setattr(user_repository, "SessionLocal", test_session_local)

    session = test_session_local()
    try:
        yield session
    finally:
        session.close()
        test_engine.dispose()
