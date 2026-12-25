"""
Sign in for the admin page.

It is separate from the merchants and the customer links: 1 account from ADMIN_EMAIL and ADMIN_PASSWORD, and a token
with its own audience. A customer token has no audience, so it never opens the admin page, and an admin token is
refused as a customer token. Without both variables nobody can sign in.
"""
import hmac
import os
import time
from datetime import datetime, timedelta, timezone
from typing import Dict, List, Optional, Tuple

import jwt
from fastapi import Depends, HTTPException, status

from app import auth

ADMIN_AUDIENCE = "mandate-admin"
SESSION_HOURS = 2
MIN_PASSWORD_LENGTH = 12
MAX_FAILED_LOGINS = 10
FAILED_LOGIN_WINDOW_SECONDS = 15 * 60

# Failed sign ins per client address. It lives in memory, so each backend process counts on its own.
_failed_logins: Dict[str, List[float]] = {}


def _admin_account() -> Optional[Tuple[str, str]]:
    email = os.getenv("ADMIN_EMAIL", "").strip().lower()
    password = os.getenv("ADMIN_PASSWORD", "")
    if not email or len(password) < MIN_PASSWORD_LENGTH:
        return None
    return email, password


def _recent_failures(client: str) -> List[float]:
    oldest = time.monotonic() - FAILED_LOGIN_WINDOW_SECONDS
    for address in list(_failed_logins):
        _failed_logins[address] = [moment for moment in _failed_logins[address] if moment > oldest]
        if not _failed_logins[address]:
            del _failed_logins[address]
    return _failed_logins.get(client, [])


def check_admin_login(email: str, password: str, client: str) -> None:
    account = _admin_account()
    if not account:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Admin sign in is not set up on the server.",
        )
    if len(_recent_failures(client)) >= MAX_FAILED_LOGINS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many attempts. Wait 15 minutes and try again.",
        )
    # Both are always compared, so the answer takes as long for a wrong email as for a wrong password
    is_email = hmac.compare_digest(email.strip().lower().encode(), account[0].encode())
    is_password = hmac.compare_digest(password.encode(), account[1].encode())
    if not (is_email and is_password):
        _failed_logins.setdefault(client, []).append(time.monotonic())
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Wrong email or password.")
    _failed_logins.pop(client, None)


def generate_admin_token() -> str:
    payload = {
        "sub": _admin_account()[0],
        "aud": ADMIN_AUDIENCE,
        "exp": datetime.now(timezone.utc) + timedelta(hours=SESSION_HOURS),
    }
    return jwt.encode(payload, auth.JWT_SECRET, algorithm=auth.ALGORITHM)


def verify_admin(token: str = Depends(auth.oauth2_scheme)) -> str:
    """Returns the email of the admin. Checks the account each time, so changing ADMIN_EMAIL ends old sessions."""
    refused = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Sign in as the admin.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    account = _admin_account()
    if not account:
        raise refused
    try:
        payload = jwt.decode(
            token, auth.JWT_SECRET, algorithms=[auth.ALGORITHM], audience=ADMIN_AUDIENCE,
            options={"require": ["exp", "aud", "sub"]},
        )
    except jwt.InvalidTokenError:
        raise refused
    if payload["sub"] != account[0]:
        raise refused
    return payload["sub"]
