from fastapi import APIRouter

from app.dashboard import build_dashboard
from app.routes.common import DbConn, Today

router = APIRouter(prefix="/api", tags=["dashboard"])


@router.get("/dashboard")
def get_dashboard(conn: DbConn, today: Today):
    return build_dashboard(conn, today)
