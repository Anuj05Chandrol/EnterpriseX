# EnterpriseX ERP

EnterpriseX is a localhost ERP for purchasing, inventory, sales, invoicing, simulated payments and accounting. It uses Next.js, Express, FastAPI, PostgreSQL and Redis/BullMQ. See the [submission report](FINAL_SUBMISSION_REPORT.md) for assessment status and evidence.

## Start on Windows

Requires Node.js 24, Python 3.11, Docker Desktop with Linux containers, and permission to use the local Docker engine. Run from the repository root in PowerShell.

```powershell
.\scripts\bootstrap.ps1
.\scripts\setup.ps1
.\scripts\start.ps1
```

- Web app at [localhost:3000](http://localhost:3000)
- Express Swagger at [localhost:4000/api/docs](http://localhost:4000/api/docs)
- FastAPI Swagger at [localhost:8000/docs](http://localhost:8000/docs)

Log in as `admin@example.test`. Obtain the synthetic password from the `SEED_PASSWORD` entry in the ignored `.env.local` file. The same seed password is used for the local demo accounts `procurement`, `warehouse`, `sales`, `finance`, and `manager` at `example.test`. Seeded accounts retain their original password on repeated migration runs.

## Demonstrate and verify

In Procurement, create an order with a vendor ID and product ID from the corresponding lists. Submit, approve and release the order. Enter one or more receipts, then post the matched invoice and record a simulated payment. The Inventory, General ledger, Invoices and Audit trail pages reflect persisted changes. Use dollars for display and integer cents in transaction forms.

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = "$PWD/.tools/playwright"
.\node_modules\.bin\playwright.cmd install chromium
.\scripts\test-all.ps1
.\scripts\capstone.ps1
$backup = .\scripts\backup.ps1
.\scripts\restore.ps1 -Backup $backup
```

The test suite creates unique synthetic records in the local database. Use the [evidence index](EVIDENCE_INDEX.md) to find test reports and screenshots. Stop workspace services with `.\scripts\stop.ps1`.

The [architecture](docs/architecture.md), [operations runbook](docs/operations.md), and [assessment matrix](EVIDENCE_MATRIX.md) describe the implementation and outstanding requirements.
