from collections.abc import Iterator
from pathlib import Path

import pytest
from app.auth import TEST_ISSUER, TokenAuth
from app.main import create_app
from fastapi.testclient import TestClient
from sqlalchemy import Engine


@pytest.fixture
def site(
    tmp_path: Path, engine: Engine, today, public_key_pem: bytes, signing_key
) -> Iterator[TestClient]:
    build = tmp_path / "dist"
    (build / "assets").mkdir(parents=True)
    (build / "index.html").write_text("<html>Accountable page</html>", encoding="utf-8")
    (build / "assets" / "app.js").write_text("console.log('app')", encoding="utf-8")
    (tmp_path / "secret.txt").write_text("keep out", encoding="utf-8")
    auth = TokenAuth(
        issuer=TEST_ISSUER,
        algorithms=["RS256"],
        signing_key=lambda _token: public_key_pem,
    )
    app = create_app(
        engine=engine,
        today=lambda: today,
        seed=False,
        auth=auth,
        frontend_dir=build,
    )
    with TestClient(app) as test_client:
        yield test_client


def test_the_root_returns_the_page(site):
    response = site.get("/")
    assert response.status_code == 200
    assert "Accountable page" in response.text


def test_a_deep_link_returns_the_page_so_the_app_can_open_it(site):
    response = site.get("/contacts/3")
    assert response.status_code == 200
    assert "Accountable page" in response.text


def test_a_built_file_is_served(site):
    response = site.get("/assets/app.js")
    assert response.status_code == 200
    assert "console.log" in response.text


def test_a_path_that_leaves_the_build_folder_gets_the_page_not_the_file(site):
    response = site.get("/..%2fsecret.txt")
    assert response.status_code == 200
    assert "keep out" not in response.text


def test_an_unknown_api_path_keeps_its_json_404(site):
    response = site.get("/api/no-such-route")
    assert response.status_code == 404
    assert response.headers["content-type"].startswith("application/json")
    assert response.json()["error"]["code"] == "not_found"


def test_health_still_answers_with_the_page_in_place(site):
    assert site.get("/api/health").json() == {"status": "ok"}


def test_no_page_is_served_when_the_frontend_is_not_built(
    engine, today, public_key_pem, tmp_path
):
    auth = TokenAuth(
        issuer=TEST_ISSUER,
        algorithms=["RS256"],
        signing_key=lambda _token: public_key_pem,
    )
    app = create_app(
        engine=engine,
        today=lambda: today,
        seed=False,
        auth=auth,
        frontend_dir=tmp_path / "missing",
    )
    with TestClient(app) as test_client:
        assert test_client.get("/contacts").status_code == 404
