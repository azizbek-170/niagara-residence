"""Tests run against their own ``crm_test`` database, which they empty each time."""

import os

import pytest

from crm import demo

# A developer's .env must not send real Telegram messages or change the limits under test.
os.environ["TELEGRAM_BOT_TOKEN"] = ""
os.environ["CLIENT_IP_HEADER"] = ""
demo.use_database("crm_test")  # must happen before the application builds its engine
demo.migrate()

from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402

from crm import ratelimit  # noqa: E402
from crm.db import engine  # noqa: E402
from crm.main import app  # noqa: E402

PASSWORD = "Test-Parol-12345"
TABLES = "lead_notes, audit, refresh_sessions, leads, apartments, complexes, users, companies"


@pytest.fixture
def client():
    with engine().begin() as connection:
        assert connection.execute(text("SELECT current_database()")).scalar() == "crm_test"
        connection.execute(text(f"TRUNCATE {TABLES} RESTART IDENTITY CASCADE"))
    demo.seed(PASSWORD)
    ratelimit.reset()
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def login(client):
    def as_user(username: str) -> dict:
        response = client.post(
            "/api/v1/auth/login", data={"username": username, "password": PASSWORD}
        )
        assert response.status_code == 200, response.text
        return {"Authorization": f"Bearer {response.json()['access_token']}"}

    return as_user
