import os
import tempfile
from pathlib import Path

import pytest
from dotenv import load_dotenv
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import URL, make_url
from sqlalchemy.orm import sessionmaker

# Load the backend-local configuration before replacing DATABASE_URL for app tests.
load_dotenv(Path(__file__).resolve().parents[1] / ".env")
_application_database_url = os.getenv("DATABASE_URL")
_mysql_test_database_url = os.getenv("TEST_DATABASE_URL")

# Never let test imports or application code connect to a developer's database.
_test_database_directory = tempfile.TemporaryDirectory(prefix="event-ticket-tests-")
os.environ["DATABASE_URL"] = URL.create(
    "sqlite",
    database=os.path.join(_test_database_directory.name, "application.db"),
).render_as_string(hide_password=False)

from app.core.database import Base


@pytest.fixture
def mysql_db_session():
    if not _mysql_test_database_url:
        pytest.skip("Set TEST_DATABASE_URL to run MySQL model tests.")

    test_url = make_url(_mysql_test_database_url)
    if test_url.drivername != "mysql+pymysql":
        pytest.fail("TEST_DATABASE_URL must use the mysql+pymysql driver.")
    if not test_url.database or not test_url.database.lower().endswith("_test"):
        pytest.fail(
            "TEST_DATABASE_URL must target a dedicated database ending in _test."
        )
    if _application_database_url:
        application_url = make_url(_application_database_url)
        if (
            test_url.host == application_url.host
            and test_url.port == application_url.port
            and test_url.database == application_url.database
        ):
            pytest.fail("TEST_DATABASE_URL must not point to the application database.")

    test_engine = create_engine(
        test_url,
        connect_args={"connect_timeout": 5},
        pool_pre_ping=True,
    )
    try:
        # Schema creation is restricted to the validated dedicated test engine.
        Base.metadata.create_all(bind=test_engine)
        with test_engine.begin() as connection:
            user_columns = {
                column["name"]
                for column in inspect(test_engine).get_columns("users")
            }
            if "role" not in user_columns:
                connection.execute(
                    text(
                        "ALTER TABLE users "
                        "ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'user'"
                    )
                )
            connection.execute(
                text(
                    "ALTER TABLE events "
                    "MODIFY COLUMN event_datetime DATETIME(6) NOT NULL"
                )
            )
        test_session_local = sessionmaker(bind=test_engine, expire_on_commit=False)
        with test_session_local() as session:
            yield session
    finally:
        test_engine.dispose()


@pytest.fixture
def db_session(tmp_path):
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

    session = test_session_local()
    try:
        yield session
    finally:
        session.close()
        test_engine.dispose()
