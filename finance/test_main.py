from fastapi.testclient import TestClient
from finance.main import app

client = TestClient(app)


def test_balanced_journal():
    response = client.post("/v1/journal/validate", json={"lines": [
        {"account": "1000", "debit": 140},
        {"account": "2000", "credit": 140},
    ]})
    assert response.json() == {"balanced": True, "debit": 140, "credit": 140, "difference": 0}


def test_imbalance():
    response = client.post("/v1/journal/validate", json={"lines": [
        {"account": "1000", "debit": 140}, {"account": "2000", "credit": 100},
    ]})
    assert response.json()["difference"] == 40


def test_invalid_line():
    assert client.post("/v1/journal/validate", json={"lines": [
        {"account": "1000", "debit": 10, "credit": 12}, {"account": "2000", "credit": 2},
    ]}).status_code == 422


def test_tax_rounds_half_up():
    assert client.post("/v1/tax", json={"subtotal": 5, "basis_points": 1000}).json() == {
        "subtotal": 5, "tax": 1, "total": 6,
    }


def test_reconciliation_distinguishes_zero_from_missing():
    assert client.post("/v1/reconcile", json={"expected": {"A": 0}, "actual": {}}).json() == {
        "balanced": False, "differences": [{"reference": "A", "expected": 0, "actual": None}],
    }


def test_private_reporting():
    assert client.get("/v1/reports/finance?start=2026-01-01&end=2026-12-31&scope=1").status_code == 401
