import base64
import json
from datetime import timedelta

import jwt
import pytest
from conftest import SIGNED_IN_EMAIL, sign_token
from cryptography.hazmat.primitives.asymmetric import rsa

PROTECTED_PATH_PARAMS = {
    "organization_id": "1",
    "contact_id": "1",
    "deal_id": "1",
    "activity_id": "1",
}


def _protected_requests(app):
    """Every API route except health, with its path filled in, for each method it takes."""
    for route_path, operations in app.openapi()["paths"].items():
        if not route_path.startswith("/api") or route_path == "/api/health":
            continue
        path = route_path
        for name, value in PROTECTED_PATH_PARAMS.items():
            path = path.replace("{" + name + "}", value)
        for method in operations:
            yield method.upper(), path


def test_every_route_except_health_refuses_a_missing_token(app, anonymous_client):
    checked = list(_protected_requests(app))
    assert len(checked) > 20
    for method, path in checked:
        response = anonymous_client.request(method, path)
        assert response.status_code == 401, f"{method} {path}"
        assert response.json() == {
            "error": {"code": "unauthenticated", "message": "Sign in to continue."}
        }


def test_health_needs_no_token(anonymous_client):
    response = anonymous_client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def _unsigned_token() -> str:
    """A token that claims no algorithm and has no signature, the classic attack the backend must refuse."""

    def encode(part: dict) -> str:
        return base64.urlsafe_b64encode(json.dumps(part).encode()).rstrip(b"=").decode()

    claims = {
        "iss": "accountable-test",
        "aud": "authenticated",
        "email": SIGNED_IN_EMAIL,
    }
    return f"{encode({'alg': 'none', 'typ': 'JWT'})}.{encode(claims)}."


@pytest.fixture
def other_key() -> rsa.RSAPrivateKey:
    return rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.mark.parametrize(
    "make_bad_token",
    [
        pytest.param(lambda key, other: sign_token(other), id="signed-by-another-key"),
        pytest.param(
            lambda key, other: sign_token(key, expires_in=timedelta(hours=-1)),
            id="expired",
        ),
        pytest.param(
            lambda key, other: sign_token(key, audience="other"), id="wrong-audience"
        ),
        pytest.param(
            lambda key, other: sign_token(key, issuer="elsewhere"), id="wrong-issuer"
        ),
        pytest.param(lambda key, other: sign_token(key, email=None), id="no-email"),
        pytest.param(lambda key, other: _unsigned_token(), id="alg-none"),
        pytest.param(
            lambda key, other: jwt.encode(
                {
                    "iss": "accountable-test",
                    "aud": "authenticated",
                    "email": SIGNED_IN_EMAIL,
                },
                key="a-shared-secret-long-enough-for-hmac-sha256",
                algorithm="HS256",
            ),
            id="hs256-with-a-secret",
        ),
    ],
)
def test_a_bad_token_is_refused_on_every_route(
    app, anonymous_client, signing_key, other_key, make_bad_token
):
    bad_token = make_bad_token(signing_key, other_key)
    headers = {"Authorization": f"Bearer {bad_token}"}
    for method, path in _protected_requests(app):
        response = anonymous_client.request(method, path, headers=headers)
        assert response.status_code == 401, f"{method} {path}"
        assert response.json()["error"]["code"] == "unauthenticated"


@pytest.mark.parametrize("header", ["Basic dXNlcjpwYXNz", "Bearer", "Token abc", ""])
def test_a_header_that_is_not_a_bearer_token_is_refused(anonymous_client, header):
    response = anonymous_client.get("/api/me", headers={"Authorization": header})
    assert response.status_code == 401


def test_me_returns_the_email_in_the_token(client):
    response = client.get("/api/me")
    assert response.status_code == 200
    assert response.json() == {"email": SIGNED_IN_EMAIL}


def test_a_signed_in_request_reaches_the_records(client):
    assert client.get("/api/organizations").status_code == 200
