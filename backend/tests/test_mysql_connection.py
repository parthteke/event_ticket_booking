import os

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.engine.url import make_url
from sqlalchemy.exc import OperationalError


def test_mysql_test_database_connection():
    # Never fall back to DATABASE_URL; this check is restricted to the test database.
    test_database_url = os.getenv("TEST_DATABASE_URL")
    if not test_database_url:
        pytest.skip("Set TEST_DATABASE_URL to run the MySQL connection check.")

    test_url = make_url(test_database_url)
    assert test_url.drivername == "mysql+pymysql"
    assert test_url.database
    assert test_url.database.lower().endswith(
        "_test"
    ), "TEST_DATABASE_URL must target a dedicated database with a _test suffix."

    application_url = os.getenv("DATABASE_URL")
    if application_url:
        application_database = make_url(application_url).database
        assert test_url.database != application_database, (
            "TEST_DATABASE_URL must not point to the application database."
        )

    test_engine = create_engine(
        test_url,
        connect_args={"connect_timeout": 5},
        pool_pre_ping=True,
    )
    try:
        with test_engine.connect() as connection:
            assert connection.scalar(text("SELECT 1")) == 1
    except OperationalError as error:
        pytest.fail(
            "Could not connect to the MySQL test database "
            f"({type(error.orig).__name__}). Check the test database service and "
            "TEST_DATABASE_URL settings.",
            pytrace=False,
        )
    finally:
        test_engine.dispose()
