"""Serves the built frontend, so one web service runs the page and the API.

Any path that is not under /api gets the page: a file in the build if there is one, otherwise index.html, so a
deep link such as /contacts/3 opens the app. An unknown /api path is not given the page; it keeps its JSON 404.
"""

from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse


def mount_frontend(app: FastAPI, build_dir: Path) -> None:
    """Add the catch-all route. Call it after the API routes, so they are matched first."""
    index = build_dir / "index.html"
    if not index.is_file():
        return
    root = build_dir.resolve()

    @app.get("/{path:path}", include_in_schema=False)
    def page(path: str) -> FileResponse:
        if path == "api" or path.startswith("api/"):
            raise HTTPException(
                status_code=404, detail={"code": "not_found", "message": "Not found."}
            )
        candidate = (root / path).resolve()
        if candidate.is_file() and candidate.is_relative_to(root):
            return FileResponse(candidate)
        return FileResponse(index)
