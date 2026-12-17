# Assessment 01 · ERP frontend architecture

## Objective

Build modular finance, procurement, inventory, sales, vendor and executive dashboards with shared navigation and permission-aware modules.

## Learner implementation checklist

- [x] Implement the behavior described below in readable source.
- [x] Provide verification and demonstration instructions for the implemented behavior.
- [ ] Close the outstanding assessment requirements and capture their evidence.

## Implementation and business rules

Responsive Next.js shell, role-aware sidebar, audited command forms, searchable lists, CSV downloads and PostgreSQL-derived KPIs. See [implementation](../../app/page.tsx), [transaction documentation](../../docs/architecture.md), [database design](../../docs/er-diagram.md), and [API contracts](../../docs/api/README.md) for applicable entities, input validation and error handling.

## Demonstration and acceptance

Start and seed the application using the [project README](../../README.md). Run `./scripts/test-all.ps1` and compare the user-visible result with the persisted record where applicable. The [master report](../17_final_submission/master_test_report.html) records executed checks and their results. Handbook acceptance remains open for the outstanding requirements.

## Evidence

- [Primary evidence](../01_frontend_architecture/overview-desktop.png)
- [Supporting verification](../01_frontend_architecture/test-results/axe.json)

## Outstanding requirements

Department comparisons, broader accessibility coverage and browser component unit tests.

**Status** · Implemented in part. See the [full evidence matrix](../ASSESSMENT_EVIDENCE_MATRIX.md).

