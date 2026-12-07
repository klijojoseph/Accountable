"""Sign-in. The backend checks the Supabase token on every request and takes the signed-in person from it.

A token is accepted only when its signature checks out against the expected key, its algorithm is on the
short list, and its issuer, audience and expiry are right. Anything else is refused with no detail.
"""

from collections.abc import Callable
from dataclasses import dataclass
from typing import Annotated, Any

import jwt
from fastapi import Header, HTTPException, Request
from jwt import PyJWKClient

from app.settings import Settings

LOCAL_EMAIL = "local@localhost"
TEST_ISSUER = "accountable-test"
AUDIENCE = "authenticated"
# Supabase signs new projects with ES256 and older ones with RS256. A shared HS256 secret is never accepted.
SUPABASE_ALGORITHMS = ["ES256", "RS256"]
TEST_ALGORITHMS = ["RS256"]


class Unauthenticated(Exception):
    """The request has no valid token. The route answers 401 with no detail."""


@dataclass(frozen=True)
class CurrentUser:
    email: str


class LocalAuth:
    """Local mode has no sign-in, so every request is the one local person."""

    def current_user(self, _authorization: str | None) -> CurrentUser:
        return CurrentUser(LOCAL_EMAIL)


class TokenAuth:
    def __init__(
        self,
        *,
        issuer: str,
        algorithms: list[str],
        signing_key: Callable[[str], Any],
    ) -> None:
        self._issuer = issuer
        self._algorithms = algorithms
        self._signing_key = signing_key

    def current_user(self, authorization: str | None) -> CurrentUser:
        token = _bearer_token(authorization)
        try:
            payload = jwt.decode(
                token,
                self._signing_key(token),
                algorithms=self._algorithms,
                audience=AUDIENCE,
                issuer=self._issuer,
                options={"require": ["exp", "iss", "aud"]},
            )
        except jwt.PyJWTError as error:
            raise Unauthenticated from error
        email = payload.get("email")
        if not isinstance(email, str) or not email:
            raise Unauthenticated
        return CurrentUser(email)


def _bearer_token(authorization: str | None) -> str:
    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise Unauthenticated
    return token


def build_auth(settings: Settings) -> LocalAuth | TokenAuth:
    if settings.mode == "local":
        return LocalAuth()
    if settings.mode == "test":
        return TokenAuth(
            issuer=TEST_ISSUER,
            algorithms=TEST_ALGORITHMS,
            signing_key=lambda _token: settings.test_public_key,
        )
    base_url = (settings.supabase_url or "").rstrip("/")
    # PyJWKClient keeps the keys and fetches them again only when a token names a key it does not hold.
    keys = PyJWKClient(f"{base_url}/auth/v1/.well-known/jwks.json", cache_keys=True)
    return TokenAuth(
        issuer=f"{base_url}/auth/v1",
        algorithms=SUPABASE_ALGORITHMS,
        signing_key=lambda token: keys.get_signing_key_from_jwt(token).key,
    )


def get_current_user(
    request: Request, authorization: Annotated[str | None, Header()] = None
) -> CurrentUser:
    try:
        return request.app.state.auth.current_user(authorization)
    except Unauthenticated:
        raise HTTPException(
            status_code=401,
            detail={"code": "unauthenticated", "message": "Sign in to continue."},
        ) from None
