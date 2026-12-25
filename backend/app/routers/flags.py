from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, StrictBool

from app.admin_auth import check_admin_login, generate_admin_token, verify_admin
from app.feature_flags import FEATURE_FLAGS, read_flags, save_flags, stored_flags

router = APIRouter(tags=["feature flags"])


class AdminLoginRequest(BaseModel):
    email: str
    password: str


class SaveFlagsRequest(BaseModel):
    changes: dict[str, StrictBool]


@router.get("/feature-flags")
def get_flags():
    """Which features are on. Public, because the customer pages need it too."""
    return read_flags()


@router.post("/admin/login")
def admin_login(req: AdminLoginRequest, request: Request):
    check_admin_login(req.email, req.password, client=request.client.host if request.client else "unknown")
    return {"token": generate_admin_token()}


@router.get("/admin/flags")
def get_admin_flags(admin: str = Depends(verify_admin)):
    """The list the admin page is built from."""
    return {"email": admin, "flags": FEATURE_FLAGS, "values": stored_flags()}


@router.patch("/admin/flags")
def change_flags(req: SaveFlagsRequest, admin: str = Depends(verify_admin)):
    try:
        return save_flags(req.changes, changed_by=admin)
    except KeyError as error:
        raise HTTPException(status_code=400, detail=f"Unknown feature flag: {error.args[0]}")
