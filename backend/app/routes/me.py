from fastapi import APIRouter

from app.routes.common import SignedIn

router = APIRouter(prefix="/api", tags=["me"])


@router.get("/me")
def get_me(user: SignedIn):
    return {"email": user.email}
