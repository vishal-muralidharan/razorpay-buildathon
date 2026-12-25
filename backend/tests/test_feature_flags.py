"""Feature flags: the list, the admin sign in, and what each flag stops."""
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import admin_auth, auth, models
from app.feature_flags import DEFAULT_FLAGS, FEATURE_FLAGS, save_flags

REPO = Path(__file__).resolve().parents[2]
MERCHANT = {"Authorization": "Bearer secret-vela"}
ADMIN = {"email": "admin@example.test", "password": "a-made-up-test-value"}


@pytest.fixture(scope="module")
def client():
    from app.database import Base, SessionLocal, engine
    from app.main import app
    from scripts.seed_demo import run_seed

    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        run_seed(db)
    finally:
        db.close()
    # Not used as a context manager: APScheduler cannot start again after another test module has stopped it
    yield TestClient(app)
    Base.metadata.drop_all(bind=engine)


@pytest.fixture(autouse=True)
def clean(client, monkeypatch):
    monkeypatch.setenv("ADMIN_EMAIL", ADMIN["email"])
    monkeypatch.setenv("ADMIN_PASSWORD", ADMIN["password"])
    admin_auth._failed_logins.clear()
    save_flags(DEFAULT_FLAGS, "test")


@pytest.fixture
def db():
    from app.database import SessionLocal

    session = SessionLocal()
    yield session
    session.close()


def turn_off(key):
    save_flags({key: False}, "test")


def admin_headers(client):
    token = client.post("/admin/login", json=ADMIN).json()["token"]
    return {"Authorization": f"Bearer {token}"}


def open_transaction(db, category="INSUFFICIENT_FUNDS"):
    """A transaction of the demo merchant with no attempt used."""
    txn = (
        db.query(models.FailedTransaction).join(models.Mandate)
        .filter(models.Mandate.merchant_name == "Vela SaaS")
        .filter(models.FailedTransaction.decline_category == category)
        .order_by(models.FailedTransaction.id.asc())
        .first()
    )
    txn.retry_count = 0
    txn.status = "PENDING"
    txn.customer_chosen_date = None
    db.commit()
    return txn


def schedule(client, txn):
    return client.post("/schedule-retry", headers=MERCHANT, json={"transaction_id": txn.id})


def steps(client, txn):
    trail = client.get(f"/audit/{txn.id}", headers=MERCHANT).json()
    return [entry["step_name"] for entry in trail["entries"]]


# The list

def test_every_listed_flag_is_checked_and_every_checked_flag_is_listed():
    backend = "\n".join(
        path.read_text(encoding="utf-8") for path in (REPO / "backend" / "app").rglob("*.py") if path.name != "feature_flags.py"
    )
    frontend = "\n".join(
        path.read_text(encoding="utf-8") for path in (REPO / "frontend" / "src").rglob("*.jsx") if ".test." not in path.name
    )
    in_backend = set(re.findall(r'(?:_flags\(\)|\bflags)\["(\w+)"\]', backend))
    in_frontend = set(re.findall(r'isEnabled\("(\w+)"\)', frontend))
    assert in_backend | in_frontend == set(DEFAULT_FLAGS)


def test_every_flag_has_the_texts_of_the_admin_page():
    for flag in FEATURE_FLAGS:
        assert flag["label"] and flag["group"] and flag["description"]
        assert isinstance(flag["default"], bool)
    assert len(DEFAULT_FLAGS) == len(FEATURE_FLAGS)


def test_defaults_count_when_nothing_is_saved_or_the_table_cannot_be_read(client, db, monkeypatch):
    db.query(models.FeatureFlag).delete()
    db.add(models.FeatureFlag(key="an_old_flag", enabled=False))
    db.commit()
    assert client.get("/feature-flags").json() == DEFAULT_FLAGS

    from sqlalchemy.exc import OperationalError
    from app import feature_flags

    def broken():
        raise OperationalError("select", {}, Exception("no table"))

    monkeypatch.setattr(feature_flags, "stored_flags", broken)
    assert client.get("/feature-flags").json() == DEFAULT_FLAGS


# The admin sign in

def test_admin_changes_a_flag_and_everyone_sees_it(client):
    headers = admin_headers(client)
    page = client.get("/admin/flags", headers=headers).json()
    assert page["email"] == ADMIN["email"]
    assert [flag["key"] for flag in page["flags"]] == list(DEFAULT_FLAGS)

    saved = client.patch("/admin/flags", headers=headers, json={"changes": {"liveFeed": False}})
    assert saved.status_code == 200
    assert client.get("/feature-flags").json() == {**DEFAULT_FLAGS, "liveFeed": False}


@pytest.mark.parametrize("changes,code", [
    ({"liveFeed": False, "nope": True}, 400), ({"liveFeed": "false"}, 422), ({"liveFeed": 0}, 422), ({"liveFeed": None}, 422),
])
def test_a_wrong_change_saves_nothing(client, changes, code):
    assert client.patch("/admin/flags", headers=admin_headers(client), json={"changes": changes}).status_code == code
    assert client.get("/feature-flags").json() == DEFAULT_FLAGS


def test_only_the_admin_gets_in(client):
    customer = {"Authorization": f"Bearer {auth.generate_customer_token(1)}"}
    for headers in ({}, MERCHANT, customer, {"Authorization": "Bearer nonsense"}):
        assert client.get("/admin/flags", headers=headers).status_code == 401
        assert client.patch("/admin/flags", headers=headers, json={"changes": {"liveFeed": False}}).status_code == 401
    assert client.get("/feature-flags").json() == DEFAULT_FLAGS


def test_an_admin_token_opens_nothing_else(client):
    headers = admin_headers(client)
    assert client.get("/transactions", headers=headers).status_code == 401
    token = headers["Authorization"].split()[1]
    body = {"transaction_id": 1, "chosen_date": "2030-01-01T00:00:00Z", "token": token}
    assert client.post("/customer-choose-date", json=body).status_code == 401


def test_a_session_ends_with_time_and_with_the_account(client, monkeypatch):
    headers = admin_headers(client)
    monkeypatch.setenv("ADMIN_EMAIL", "someone.else@example.test")
    assert client.get("/admin/flags", headers=headers).status_code == 401
    monkeypatch.setenv("ADMIN_EMAIL", ADMIN["email"])
    monkeypatch.setattr(admin_auth, "SESSION_HOURS", -1)
    assert client.get("/admin/flags", headers=admin_headers(client)).status_code == 401


@pytest.mark.parametrize("name,value", [("ADMIN_EMAIL", ""), ("ADMIN_PASSWORD", ""), ("ADMIN_PASSWORD", "too-short")])
def test_nobody_signs_in_without_a_full_account(client, monkeypatch, name, value):
    monkeypatch.setenv(name, value)
    login = {**ADMIN, "password": value} if name == "ADMIN_PASSWORD" else {**ADMIN, "email": value}
    assert client.post("/admin/login", json=login).status_code == 503


def test_wrong_logins_are_refused_and_then_blocked(client):
    wrong = [{**ADMIN, "password": "wrong"}, {**ADMIN, "email": "wrong@example.test"}]
    answers = [client.post("/admin/login", json=wrong[i % 2]) for i in range(admin_auth.MAX_FAILED_LOGINS)]
    assert {answer.status_code for answer in answers} == {401}
    assert {answer.json()["detail"] for answer in answers} == {"Wrong email or password."}
    assert client.post("/admin/login", json=ADMIN).status_code == 429


# What each flag stops

def test_scheduling_off_uses_no_attempt_and_the_cap_still_answers_first(client, db):
    txn = open_transaction(db)
    turn_off("retryScheduling")
    assert schedule(client, txn).status_code == 403
    db.refresh(txn)
    assert txn.retry_count == 0

    txn.retry_count = 3
    db.commit()
    assert schedule(client, txn).status_code == 400


def test_messages_off_still_plans_the_retry(client, db):
    txn = open_transaction(db)
    before = db.query(models.NudgeLog).filter_by(transaction_id=txn.id).count()
    turn_off("customerMessages")
    response = schedule(client, txn)
    assert response.status_code == 200
    assert response.json()["status"] == "SCHEDULED"
    assert steps(client, txn)[-2:] == ["RETRY_SCHEDULED", "NUDGE_SKIPPED"]
    assert db.query(models.NudgeLog).filter_by(transaction_id=txn.id).count() == before


def test_smart_timing_off_waits_the_fixed_days(client, db):
    from app.liquidity_predictor import predict_liquidity_window

    txn = open_transaction(db)
    turn_off("smartTiming")
    after = datetime(2030, 1, 1, 10, tzinfo=timezone.utc)
    date, _, method, _, shap_values = predict_liquidity_window(db, txn, after=after)
    assert (date, method, shap_values) == (after + timedelta(days=3), "fixed_delay", None)


def test_execution_off_holds_the_retry_and_on_sends_it(client, db, monkeypatch):
    from app import jobs

    sent = []

    def debit(**kwargs):
        sent.append(kwargs["idempotency_key"])
        return {"simulated": True}

    monkeypatch.setattr(jobs, "attempt_recurring_debit", debit)
    txn = open_transaction(db)
    schedule(client, txn)
    decision = db.query(models.RetryDecision).filter_by(transaction_id=txn.id).order_by(models.RetryDecision.id.desc()).first()

    turn_off("retryExecution")
    assert client.post("/execute-retry", headers=MERCHANT, json={"transaction_id": txn.id}).status_code == 403
    jobs.execute_retry_job(decision.id)
    jobs.execute_retry_job(decision.id)
    db.expire_all()
    assert sent == []
    assert (decision.outcome, txn.retry_count, txn.status) == ("PENDING", 1, "SCHEDULED")
    assert steps(client, txn).count("RETRY_HELD") == 1
    assert jobs.scheduler.get_job(f"retry-{decision.id}") is not None

    save_flags({"retryExecution": True}, "test")
    jobs.execute_retry_job(decision.id)
    db.expire_all()
    assert len(sent) == 1
    assert decision.outcome != "PENDING"


def test_no_money_moves_when_the_flags_cannot_be_read(client, db, monkeypatch):
    from app import jobs

    txn = open_transaction(db)
    schedule(client, txn)
    decision = db.query(models.RetryDecision).filter_by(transaction_id=txn.id).order_by(models.RetryDecision.id.desc()).first()

    def broken():
        raise RuntimeError("no database")

    monkeypatch.setattr(jobs, "stored_flags", broken)
    monkeypatch.setattr(jobs, "attempt_recurring_debit", lambda **_: pytest.fail("sent a retry"))
    with pytest.raises(RuntimeError):
        jobs.execute_retry_job(decision.id)


def test_outage_detection_off_marks_no_bank_down_but_lets_one_recover(client, db):
    from app.jobs import detect_bank_outages_job

    mandate = db.query(models.Mandate).first()
    bank = db.query(models.BankStatus).filter_by(bank_name=mandate.bank_name).first()
    other = db.query(models.BankStatus).filter(models.BankStatus.id != bank.id).first()
    bank.status, other.status, other.normal_windows_count = "UP", "DOWN", 3
    failures = [models.FailedTransaction(
        mandate_id=mandate.id, customer_id=mandate.customer_id, amount=10, decline_code="U30",
        decline_category="BANK_OUTAGE", failed_at=datetime.now(timezone.utc),
    ) for _ in range(5)]
    db.add_all(failures)
    db.commit()

    turn_off("outageDetection")
    detect_bank_outages_job()
    db.expire_all()
    assert (bank.status, other.status) == ("UP", "UP")

    save_flags({"outageDetection": True}, "test")
    detect_bank_outages_job()
    db.expire_all()
    assert bank.status == "DOWN"


def test_picking_a_date_off(client, db):
    txn = open_transaction(db)
    body = {"transaction_id": txn.id, "chosen_date": "2030-01-01T00:00:00Z", "token": auth.generate_customer_token(txn.id)}
    turn_off("selfScheduling")
    assert client.post("/customer-choose-date", json=body).status_code == 403
    assert client.post("/customer-choose-date", json={**body, "token": "x"}).status_code == 401
    save_flags({"selfScheduling": True}, "test")
    assert client.post("/customer-choose-date", json=body).status_code == 200


def test_mandate_setup_off_lets_an_open_payment_finish(client):
    customer = client.post("/registration/customers", json={"name": "A", "phone": "1", "email": "a@example.test"}).json()
    order = client.post("/registration/orders", json=customer).json()
    turn_off("mandateSetup")
    assert client.post("/registration/customers", json={"name": "B", "phone": "2", "email": "b@example.test"}).status_code == 403
    assert client.post("/registration/orders", json=customer).status_code == 403
    done = client.post("/registration/verify", json={
        **customer, "razorpay_payment_id": "pay_SIM1", "razorpay_order_id": order["order_id"], "razorpay_signature": "simulated_signature",
    })
    assert done.status_code == 200
