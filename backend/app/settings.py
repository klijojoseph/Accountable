"""Settings from the environment and from the .env file, checked when the app starts.

Three modes:
- local: no Supabase settings. One SQLite file, and no sign-in.
- supabase: DATABASE_URL, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are all set.
- test: only ACCOUNTABLE_TEST_PUBLIC_KEY is set. End-to-end tests sign in with a test key.
  It is refused whenever a database URL or RENDER is set, so it can never reach the deployed app.
"""

import os
from collections.abc import Mapping, MutableMapping
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

ROOT = Path(__file__).resolve().parents[2]
ENV_FILE = ROOT / ".env"
SUPABASE_VARIABLES = ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")
TEST_KEY_VARIABLE = "ACCOUNTABLE_TEST_PUBLIC_KEY"

Mode = Literal["local", "supabase", "test"]


class SettingsError(RuntimeError):
    """The settings cannot start the app. The message names what to fix and never shows a value."""


@dataclass(frozen=True)
class Settings:
    mode: Mode
    database_url: str | None = None
    supabase_url: str | None = None
    test_public_key: str | None = None


def load_env_file(
    path: Path = ENV_FILE, environ: MutableMapping[str, str] = os.environ
) -> None:
    """Set the variables from the .env file that the environment does not set yet.

    A variable that is set to nothing counts as set, so a test can switch a setting off by giving it an empty value.
    """
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        environ.setdefault(key.strip(), value.strip().strip("\"'"))


def read_settings(environ: Mapping[str, str] = os.environ) -> Settings:
    """Read and check the settings. Raises SettingsError when they do not add up to one mode."""
    database_url = environ.get("DATABASE_URL") or None
    supabase_url = environ.get("SUPABASE_URL") or None
    publishable_key = environ.get("SUPABASE_PUBLISHABLE_KEY") or None
    test_key = environ.get(TEST_KEY_VARIABLE) or None
    render = bool(environ.get("RENDER"))

    values = {
        "DATABASE_URL": database_url,
        "SUPABASE_URL": supabase_url,
        "SUPABASE_PUBLISHABLE_KEY": publishable_key,
    }
    if test_key and (render or database_url or supabase_url):
        raise SettingsError(
            f"{TEST_KEY_VARIABLE} is for end-to-end tests only. "
            "Remove it when a database URL, a Supabase setting or RENDER is set."
        )
    missing = [name for name in SUPABASE_VARIABLES if values[name] is None]
    if render and missing:
        raise SettingsError(
            f"This app runs on Render, so it needs {', '.join(SUPABASE_VARIABLES)}. "
            f"Missing: {', '.join(missing)}."
        )
    if len(missing) == len(SUPABASE_VARIABLES):
        if test_key:
            return Settings(mode="test", test_public_key=test_key)
        return Settings(mode="local")
    if missing:
        raise SettingsError(
            f"Sign-in needs all of {', '.join(SUPABASE_VARIABLES)}. "
            f"Missing: {', '.join(missing)}."
        )
    return Settings(
        mode="supabase", database_url=database_url, supabase_url=supabase_url
    )
