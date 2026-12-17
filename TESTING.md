# Testing

Run `.\scripts\test-all.ps1` after setup and startup. It runs type checking, merged Compose validation, migrations, Supertest/PostgreSQL scenarios, pytest, the Next.js build, Playwright, a finance benchmark and live service checks. Each stage writes a log and the runner returns failure if a stage fails.

The PostgreSQL suite tests partial receipts, mismatched invoices, reservation and moving-average valuation, simulated payment allocation, idempotency, concurrency, authorization, token rotation and rollback. Playwright exercises purchase-to-pay and order-to-cash, role navigation, responsive layout, accessibility and Swagger. The retry-safe checks create synthetic rows with unique identifiers.

The [HTML report](evidence/17_final_submission/master_test_report.html) and [JSON report](evidence/17_final_submission/master_test_report.json) contain the latest recorded result. The [capstone](evidence/16_capstone/README.md) links to its targeted run. Dependency audit and container rehearsal have independent evidence.
