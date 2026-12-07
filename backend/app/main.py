"""The FastAPI application. `create_app` lets tests pass their own database, clock and sign-in."""

import logging
from collections.abc import Callable
from contextlib import asynccontextmanager
from datetime import date
from pathlib import Path

from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import Engine
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.auth import LocalAuth, TokenAuth, build_auth, get_current_user
from app.db import make_engine
from app.routes import activities, contacts, dashboard, deals, me, organizations, search
from app.seed import seed_if_empty
from app.settings import ROOT, load_env_file, read_settings
from app.static import mount_frontend

logger = logging.getLogger("accountable")


def _error(status: int, code: str, message: str, **extra) -> JSONResponse:
    return JSONResponse(
        status_code=status,
        content={"error": {"code": code, "message": message, **extra}},
    )


def create_app(
    engine: Engine | None = None,
    today: Callable[[], date] | None = None,
    seed: bool = True,
    auth: LocalAuth | TokenAuth | None = None,
    frontend_dir: Path = ROOT / "frontend" / "dist",
) -> FastAPI:
    if auth is None:
        auth = build_auth(read_settings())

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        if isinstance(app.state.auth, LocalAuth):
            logger.warning(
                "Accountable is running in local mode: there is no sign-in. "
                "Set the Supabase settings in .env to sign in."
            )
        if app.state.engine is None:
            app.state.engine = make_engine()
        if seed:
            seed_if_empty(app.state.engine, app.state.today())
        yield

    app = FastAPI(title="Accountable", lifespan=lifespan)
    app.state.engine = engine
    app.state.today = today or date.today
    app.state.auth = auth

    @app.exception_handler(StarletteHTTPException)
    async def _http_error(
        _request: Request, exc: StarletteHTTPException
    ) -> JSONResponse:
        if isinstance(exc.detail, dict):
            return _error(exc.status_code, exc.detail["code"], exc.detail["message"])
        return _error(exc.status_code, "http_error", str(exc.detail))

    @app.exception_handler(RequestValidationError)
    async def _validation_error(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        fields = {
            ".".join(str(part) for part in error["loc"] if part != "body"): error["msg"]
            for error in exc.errors()
        }
        return _error(
            422, "validation_error", "Some fields need attention.", fields=fields
        )

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    # Every route except health needs a valid token.
    signed_in = [Depends(get_current_user)]
    for router in (
        me.router,
        search.router,
        organizations.router,
        contacts.router,
        deals.router,
        activities.router,
        dashboard.router,
    ):
        app.include_router(router, dependencies=signed_in)

    mount_frontend(app, frontend_dir)
    return app


# The settings in .env apply when the server starts. Tests build their own app and do not start it.
load_env_file()
app = create_app()
