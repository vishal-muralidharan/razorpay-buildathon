"""
Feature flags.

FEATURE_FLAGS is the only list. To add a flag, add 1 entry here and check it where the feature runs: with
`read_flags()["yourKey"]` in the backend, and with `isEnabled("yourKey")` in the frontend. The admin page lists it
by itself, and tests/test_feature_flags.py fails when a flag is never checked.

Some things have no flag on purpose: the NPCI cap of 3 attempts, the blocked hours, the audit ledger, the webhooks,
the last step of a mandate that was already paid for, and the admin sign in.
"""
import logging
from datetime import datetime, timezone

from sqlalchemy.exc import SQLAlchemyError

from app import models
from app.database import SessionLocal

logger = logging.getLogger(__name__)

FEATURE_FLAGS = [
    {
        "key": "retryExecution",
        "label": "Sending retries",
        "group": "Recovery",
        "default": True,
        "description": "Sends due retries to the bank. While it is off, due retries wait and no attempt is lost.",
        "confirm": "While it is off, no payment is retried. Retries that are due wait and are checked again every hour.",
    },
    {
        "key": "retryScheduling",
        "label": "Scheduling retries",
        "group": "Recovery",
        "default": True,
        "description": "Planning new retries. Retries that are already planned still run.",
    },
    {
        "key": "smartTiming",
        "label": "Predicted retry dates",
        "group": "Recovery",
        "default": True,
        "description": "Lets the model pick the date. While it is off, a retry waits the fixed number of days of the merchant.",
    },
    {
        "key": "outageDetection",
        "label": "Bank outage detection",
        "group": "Recovery",
        "default": True,
        "description": "Marks a bank as down when many payments fail at once. Reports from the bank status webhook count either way.",
    },
    {
        "key": "customerMessages",
        "label": "Customer messages",
        "group": "Customers",
        "default": True,
        "description": "The WhatsApp message after a retry is planned. The retry is planned either way.",
    },
    {
        "key": "selfScheduling",
        "label": "Customers pick a date",
        "group": "Customers",
        "default": True,
        "description": "The page behind the link in the messages. The message text keeps the link, so turn off the messages too.",
    },
    {
        "key": "mandateSetup",
        "label": "New mandates",
        "group": "Customers",
        "default": True,
        "description": "The mandate setup page and its API. A payment that is already open can still finish.",
    },
    {
        "key": "categoryChart",
        "label": "Category chart",
        "group": "Dashboard",
        "default": True,
        "description": "The chart of failures by category.",
    },
    {
        "key": "liveFeed",
        "label": "Live decision feed",
        "group": "Dashboard",
        "default": True,
        "description": "The list of the latest retry decisions.",
    },
    {
        "key": "demoTools",
        "label": "Demo buttons",
        "group": "Dashboard",
        "default": True,
        "description": "The compliance test and the buttons that act as the customer. Turn them off for a real merchant.",
    },
]

DEFAULT_FLAGS = {flag["key"]: flag["default"] for flag in FEATURE_FLAGS}


def stored_flags() -> dict:
    """The saved flags on top of the defaults. Raises when the database cannot be read."""
    db = SessionLocal()
    try:
        saved = {row.key: row.enabled for row in db.query(models.FeatureFlag).all()}
    finally:
        db.close()
    return {**DEFAULT_FLAGS, **{key: value for key, value in saved.items() if key in DEFAULT_FLAGS}}


def read_flags() -> dict:
    """Like stored_flags, but the defaults count when the database cannot be read."""
    try:
        return stored_flags()
    except SQLAlchemyError:
        logger.exception("Could not read the feature flags: the defaults count.")
        return dict(DEFAULT_FLAGS)


def save_flags(changes: dict, changed_by: str) -> dict:
    """Saves true or false for each key of `changes`, all or nothing. Raises KeyError for a key that is not listed."""
    for key in changes:
        if key not in DEFAULT_FLAGS:
            raise KeyError(key)
    db = SessionLocal()
    try:
        for key, enabled in changes.items():
            db.merge(models.FeatureFlag(
                key=key, enabled=enabled, updated_by=changed_by, updated_at=datetime.now(timezone.utc),
            ))
        db.commit()
    finally:
        db.close()
    logger.info("Feature flags changed: %s", changes)
    return stored_flags()
