"""Shared test setup: each test gets its own empty database file, a fixed "today", and a sign-in key.

The test key is made once per run. `client` sends a token signed with it, so every route is tested
as a signed-in person. `anonymous_client` sends no token.
"""

from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta

import jwt
import pytest
from app.auth import AUDIENCE, TEST_ISSUER, TokenAuth
from app.db import create_schema, make_engine
from app.main import create_app
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient
from sqlalchemy import Engine

TODAY = date(2026, 12, 3)
SIGNED_IN_EMAIL = "dana@example.com"


@pytest.fixture(scope="session")
def signing_key() -> rsa.RSAPrivateKey:
    return rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.fixture(scope="session")
def public_key_pem(signing_key: rsa.RSAPrivateKey) -> bytes:
    return signing_key.public_key().public_bytes(
        serialization.Encoding.PEM,
        serialization.PublicFormat.SubjectPublicKeyInfo,
    )


def sign_token(
    private_key: rsa.RSAPrivateKey,
    *,
    email: str | None = SIGNED_IN_EMAIL,
    expires_in: timedelta = timedelta(hours=1),
    issuer: str = TEST_ISSUER,
    audience: str = AUDIENCE,
    algorithm: str = "RS256",
) -> str:
    claims = {
        "iss": issuer,
        "aud": audience,
        "exp": datetime.now(UTC) + expires_in,
        "role": "authenticated",
    }
    if email is not None:
        claims["email"] = email
    return jwt.encode(claims, private_key, algorithm=algorithm)


@pytest.fixture
def token(signing_key: rsa.RSAPrivateKey) -> str:
    return sign_token(signing_key)


@pytest.fixture
def engine(tmp_path) -> Iterator[Engine]:
    engine = make_engine(tmp_path / "test.db")
    create_schema(engine)
    yield engine
    engine.dispose()


@pytest.fixture
def today() -> date:
    return TODAY


@pytest.fixture
def app(engine: Engine, today: date, public_key_pem: bytes):
    auth = TokenAuth(
        issuer=TEST_ISSUER,
        algorithms=["RS256"],
        signing_key=lambda _token: public_key_pem,
    )
    return create_app(engine=engine, today=lambda: today, seed=False, auth=auth)


@pytest.fixture
def client(app, token: str) -> Iterator[TestClient]:
    with TestClient(app, headers={"Authorization": f"Bearer {token}"}) as test_client:
        yield test_client


@pytest.fixture
def anonymous_client(app) -> Iterator[TestClient]:
    with TestClient(app) as test_client:
        yield test_client
