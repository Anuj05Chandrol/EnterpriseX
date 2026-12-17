# EnterpriseX final submission report

EnterpriseX is running locally with a Next.js frontend, Express ERP API, FastAPI reporting service, PostgreSQL database and Redis/BullMQ worker. Purchase-to-pay and order-to-cash were exercised end to end in the browser. The handbook required more than the verified application covers. All 15 assessments have documented implementations and evidence, with outstanding criteria recorded in the assessment matrix.

## Verified business behavior

- Requisition submission, manager approval, release, partial receipt, invoice matching and simulated payment allocation persisted in PostgreSQL.
- Sales approval, reservation, dispatch, inventory costing, customer invoicing and collection completed through the browser and API.
- A failed second receipt line rolled back an inventory update, movement and accounting journal together. Duplicate invoices, over-receipts, overpayments, and conflicting idempotency keys were rejected.
- Concurrent receipts respected remaining quantities, and concurrent retries returned one result. Warehouse adjustments, scoped transfers and credit notes produced balanced journals.
- Selected module boundaries, six roles, approval limits, refresh rotation and replay revocation passed. PostgreSQL rejected unbalanced journals and changes to posted lines.
- FastAPI served date-scoped PostgreSQL reports using a dedicated read-only role. A synthetic notification failed twice, was corrected and retried, and produced a local mail fixture.
- Synthetic incident checks detected stock valuation drift, incomplete fulfillment and missing movement journals. Diagnostic counts returned to zero after rollback.

## Verification

| Suite | Passed | Failed |
| --- | ---: | ---: |
| PostgreSQL and Express | 11 | 0 |
| Python finance | 6 | 0 |
| Playwright browser | 6 | 0 |
| Redis notification recovery | 1 | 0 |
| **Total** | **24** | **0** |

All 10 pipeline checks passed. Additional verified operations include Docker image builds and private container smoke checks, PostgreSQL backup and restoration, npm production dependency audit, and a dedicated capstone rerun. The two-page automated accessibility scan found zero WCAG A/AA violations in the tested views. The dependency audit reported zero known vulnerabilities in the production npm inventory at the time of the run. It covers npm dependency advisories.

- [Master verification report](evidence/17_final_submission/master_test_report.html)
- [Machine-readable results](evidence/17_final_submission/master_test_report.json)
- [Docker rehearsal](evidence/09_docker_infrastructure/container-rehearsal.log)
- [Backup and restore](evidence/14_local_deployment/backup-restore.log)
- [Capstone](evidence/16_capstone/README.md)
- [Evidence index](evidence/EVIDENCE_INDEX.md)

## Assessment status and outstanding work

The [assessment tracker](ASSESSMENT_TRACKER.md) and [evidence matrix](evidence/ASSESSMENT_EVIDENCE_MATRIX.md) record partial coverage for all 15 assessments. The [scorecard](ASSESSMENT_SCORECARD.md) contains provisional implementation estimates. The [learner checklist](LEARNER_COMPLETION_CHECKLIST.md) leaves overall completion and technical review open.

Outstanding items include separate quotations and receipt headers, approval escalation, warehouse bins and formal quality reviews, richer financial statement and report exports, broader report filters and load tests, an isolated staging dataset, and corrective workflows for committed incidents. The [known limitations](KNOWN_LIMITATIONS.md) document the remaining scope and unexecuted work. Videos, broader accessibility testing, and human release approval remain open.

## Local operation

Run from the workspace root in PowerShell.

```powershell
.\scripts\bootstrap.ps1
.\scripts\setup.ps1
.\scripts\start.ps1
```

Open the [ERP](http://localhost:3000), [Express Swagger](http://localhost:4000/api/docs) or [FastAPI Swagger](http://localhost:8000/docs). The seeded administrator is `admin@example.test` and its synthetic password is stored under `SEED_PASSWORD` in the ignored workspace `.env.local`. Setup and recovery details are in the [README](README.md).

The source and evidence package is [EnterpriseX-submission.zip](release/EnterpriseX-submission.zip). Local credentials, databases, platform dependencies and Docker engine caches are outside the ZIP. Payments, email and vendor lookup use synthetic local behavior. Development and rehearsal remained local. No source was pushed to GitHub and no cloud service was deployed.

