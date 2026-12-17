import csv
import hmac
import io
import os
from datetime import date
from typing import Annotated

import psycopg
from fastapi import FastAPI, Header, HTTPException, Query, Response
from fastapi.openapi.docs import get_swagger_ui_html
from psycopg.rows import dict_row
from pydantic import BaseModel, Field, model_validator

app = FastAPI(title="EnterpriseX Finance and Reporting", version="1.0.0", docs_url=None, redoc_url=None)
Money = Annotated[int, Field(ge=0, le=10**15, strict=True)]


class JournalLine(BaseModel):
    account: Annotated[str, Field(pattern=r"^\d{4}$")]
    debit: Money = 0
    credit: Money = 0

    @model_validator(mode="after")
    def check_side(self):
        if bool(self.debit) == bool(self.credit):
            raise ValueError("Select exactly one nonzero side")
        return self


class Journal(BaseModel):
    lines: Annotated[list[JournalLine], Field(min_length=2, max_length=500)]


class TaxRequest(BaseModel):
    subtotal: Money
    basis_points: Annotated[int, Field(ge=0, le=10000, strict=True)]


class Reconciliation(BaseModel):
    expected: Annotated[dict[str, Money], Field(max_length=10000)]
    actual: Annotated[dict[str, Money], Field(max_length=10000)]


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/docs", include_in_schema=False)
def swagger():
    assets = "http://127.0.0.1:4000/api/docs/"
    return get_swagger_ui_html(
        openapi_url="/openapi.json", title="EnterpriseX Finance API",
        swagger_js_url=assets + "swagger-ui-bundle.js",
        swagger_css_url=assets + "swagger-ui.css",
        swagger_favicon_url=assets + "favicon-32x32.png",
    )


@app.post("/v1/journal/validate")
def validate(journal: Journal):
    debit = sum(line.debit for line in journal.lines)
    credit = sum(line.credit for line in journal.lines)
    return {"balanced": debit == credit, "debit": debit, "credit": credit, "difference": debit - credit}


@app.post("/v1/tax")
def tax(request: TaxRequest):
    amount = (request.subtotal * request.basis_points + 5000) // 10000
    return {"subtotal": request.subtotal, "tax": amount, "total": request.subtotal + amount}


@app.post("/v1/reconcile")
def reconcile(request: Reconciliation):
    keys = sorted(request.expected.keys() | request.actual.keys())
    rows = [{"reference": key, "expected": request.expected.get(key), "actual": request.actual.get(key)}
            for key in keys if request.expected.get(key) != request.actual.get(key)]
    return {"balanced": not rows, "differences": rows}


REPORTS = {
    "finance": """SELECT l.account dimension, sum(l.debit)::bigint debit, sum(l.credit)::bigint credit
                  FROM journals j JOIN journal_lines l ON l.journal=j.id
                  WHERE j.scope=%s AND j.posted_at >= %s AND j.posted_at < %s+interval '1 day'
                  GROUP BY l.account ORDER BY l.account""",
    "inventory": """SELECT p.sku dimension,sum(m.quantity)::bigint units,sum(m.value)::bigint cents
                    FROM (SELECT scope,product,value,quantity,created_at FROM movements
                          UNION ALL SELECT scope,product,value,quantity,created_at FROM stock_events) m
                    JOIN products p ON m.product=p.id
                    WHERE m.scope=%s AND m.created_at >= %s AND m.created_at < %s+interval '1 day'
                    GROUP BY p.sku ORDER BY p.sku""",
    "procurement": """SELECT state dimension,count(*) count FROM orders WHERE scope=%s AND created_at >= %s
                      AND created_at < %s+interval '1 day' AND kind='purchase' GROUP BY state ORDER BY state""",
    "sales": """SELECT state dimension,count(*) count FROM orders WHERE scope=%s AND created_at >= %s
                AND created_at < %s+interval '1 day' AND kind='sale' GROUP BY state ORDER BY state""",
}


@app.get("/v1/reports/{domain}")
def report(domain: str, start: date, end: date, scope: Annotated[int, Query(gt=0)],
           x_reporting_key: Annotated[str, Header()] = "", format: str = "json",
           limit: Annotated[int, Query(ge=1, le=100)] = 100,
           offset: Annotated[int, Query(ge=0)] = 0):
    secret = os.getenv("REPORTING_KEY")
    if not secret or not hmac.compare_digest(secret, x_reporting_key):
        raise HTTPException(401, "Reporting service credentials required")
    if end < start or format not in {"json", "csv"}:
        raise HTTPException(422, "Invalid date range or format")
    if domain not in {*REPORTS, "consolidated"}:
        raise HTTPException(404, "Report unavailable")
    domains = REPORTS if domain == "consolidated" else [domain]
    if domain == "consolidated" and format == "csv":
        raise HTTPException(422, "CSV requires one report domain")
    try:
        with psycopg.connect(os.environ["REPORTING_DATABASE_URL"], connect_timeout=3, row_factory=dict_row) as conn:
            conn.execute("SET TRANSACTION READ ONLY")
            conn.execute("SET LOCAL statement_timeout='5s'")
            data = {name: conn.execute(REPORTS[name] + " LIMIT %s OFFSET %s", (scope, start, end, limit, offset)).fetchall()
                    for name in domains}
    except (psycopg.Error, KeyError) as error:
        raise HTTPException(503, "Reporting database unavailable") from error
    if format == "csv":
        output = io.StringIO()
        rows = data[domain]
        if rows:
            writer = csv.DictWriter(output, fieldnames=list(rows[0]))
            writer.writeheader()
            for row in rows:
                writer.writerow({key: ("'" + value if isinstance(value, str) and value.lstrip().startswith(("=", "+", "-", "@")) else value)
                                 for key, value in row.items()})
        return Response(output.getvalue(), media_type="text/csv")
    return {"data": data, "limit": limit, "offset": offset}
