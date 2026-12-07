from pathlib import Path

import pytest
from app.auth import LocalAuth, TokenAuth, build_auth
from app.db import postgres_url
from app.settings import SettingsError, load_env_file, read_settings

SUPABASE = {
    "DATABASE_URL": "postgresql://user:pass@db.example.test:5432/postgres",
    "SUPABASE_URL": "https://abc.supabase.test",
    "SUPABASE_PUBLISHABLE_KEY": "sb_publishable_test",
}


def test_nothing_set_is_local_mode():
    settings = read_settings({})
    assert settings.mode == "local"
    assert isinstance(build_auth(settings), LocalAuth)


def test_all_three_supabase_settings_are_supabase_mode():
    settings = read_settings(SUPABASE)
    assert settings.mode == "supabase"
    assert settings.supabase_url == "https://abc.supabase.test"
    assert isinstance(build_auth(settings), TokenAuth)


def test_empty_values_count_as_not_set():
    assert read_settings({"DATABASE_URL": "", "SUPABASE_URL": ""}).mode == "local"


@pytest.mark.parametrize("missing", list(SUPABASE))
def test_some_supabase_settings_without_the_rest_is_refused(missing):
    partial = {key: value for key, value in SUPABASE.items() if key != missing}
    with pytest.raises(SettingsError, match=missing):
        read_settings(partial)


def test_render_refuses_to_start_with_a_setting_missing():
    partial = {key: value for key, value in SUPABASE.items() if key != "SUPABASE_URL"}
    with pytest.raises(SettingsError, match="SUPABASE_URL"):
        read_settings({**partial, "RENDER": "true"})


def test_render_with_all_settings_is_supabase_mode():
    assert read_settings({**SUPABASE, "RENDER": "true"}).mode == "supabase"


def test_render_never_runs_in_local_mode():
    with pytest.raises(SettingsError):
        read_settings({"RENDER": "true"})


TEST_KEY = {"ACCOUNTABLE_TEST_PUBLIC_KEY": "-----BEGIN PUBLIC KEY-----"}


def test_the_test_key_alone_is_test_mode():
    settings = read_settings(TEST_KEY)
    assert settings.mode == "test"
    assert settings.test_public_key == TEST_KEY["ACCOUNTABLE_TEST_PUBLIC_KEY"]


@pytest.mark.parametrize(
    "extra",
    [
        {"DATABASE_URL": "postgresql://x"},
        {"SUPABASE_URL": "https://abc.supabase.test"},
        {"RENDER": "true"},
    ],
)
def test_the_test_key_is_refused_with_a_database_url_supabase_or_render(extra):
    with pytest.raises(SettingsError, match="end-to-end tests only"):
        read_settings({**TEST_KEY, **extra})


def test_the_test_key_is_refused_with_all_supabase_settings():
    with pytest.raises(SettingsError, match="end-to-end tests only"):
        read_settings({**SUPABASE, **TEST_KEY})


def test_env_file_fills_only_variables_the_environment_does_not_set(tmp_path: Path):
    env_file = tmp_path / ".env"
    env_file.write_text(
        '# a comment\nSUPABASE_URL="https://from-file.test"\nDATABASE_URL=postgresql://file\n\nnot a setting\n',
        encoding="utf-8",
    )
    environ = {"DATABASE_URL": ""}
    load_env_file(env_file, environ)
    assert environ == {
        "DATABASE_URL": "",
        "SUPABASE_URL": "https://from-file.test",
    }


def test_a_missing_env_file_is_ignored(tmp_path: Path):
    environ: dict[str, str] = {}
    load_env_file(tmp_path / "missing.env", environ)
    assert environ == {}


def test_postgres_addresses_use_the_psycopg_driver():
    assert postgres_url("postgresql://u:p@h/db") == "postgresql+psycopg://u:p@h/db"
    assert postgres_url("postgres://u:p@h/db") == "postgresql+psycopg://u:p@h/db"
    assert postgres_url("sqlite:///x.db") == "sqlite:///x.db"
