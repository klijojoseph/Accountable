"""The six pipeline stages, read from shared/stages.json so the backend and frontend agree."""

import json
from dataclasses import dataclass
from pathlib import Path

_STAGES_FILE = Path(__file__).resolve().parents[2] / "shared" / "stages.json"


@dataclass(frozen=True)
class Stage:
    name: str
    order: int
    probability: int
    colour: str


_data = json.loads(_STAGES_FILE.read_text(encoding="utf-8"))

STAGES: tuple[Stage, ...] = tuple(
    Stage(**item)
    for item in sorted(_data["open"] + _data["closed"], key=lambda s: s["order"])
)
STAGE_NAMES: tuple[str, ...] = tuple(s.name for s in STAGES)
OPEN_STAGE_NAMES: tuple[str, ...] = tuple(s["name"] for s in _data["open"])
CLOSED_STAGE_NAMES: tuple[str, ...] = tuple(s["name"] for s in _data["closed"])
DEFAULT_PROBABILITY: dict[str, int] = {s.name: s.probability for s in STAGES}


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGE_NAMES
