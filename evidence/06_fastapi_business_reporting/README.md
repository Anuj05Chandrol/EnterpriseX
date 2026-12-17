# Assessment 06 · FastAPI business reporting

## Objective

Build consolidated finance, inventory, procurement, and sales analytics with clearly defined metrics and query efficiency.

## Learner implementation checklist

- [x] Implement the behavior described below in readable source.
- [x] Provide verification and demonstration instructions for the implemented behavior.
- [ ] Close the outstanding assessment requirements and capture their evidence.

## Implementation and business rules

Date-scoped PostgreSQL aggregates with read-only database credentials, paging, CSV and comprehensive report endpoint. See [implementation](../../api/reporting.ts), [transaction documentation](../../docs/architecture.md), [database design](../../docs/er-diagram.md), and [API contracts](../../docs/api/README.md) for applicable entities, input validation and error handling.

## Demonstration and acceptance

Start and seed the application using the [project README](../../README.md). Run `./scripts/test-all.ps1` and compare the user-visible result with the persisted record where applicable. The [master report](../17_final_submission/master_test_report.html) records executed checks and their results. Handbook acceptance remains open for the outstanding requirements.

## Evidence

- [Primary evidence](../06_fastapi_business_reporting/consolidated.json)
- [Supporting verification](../14_local_deployment/live-service-verification.log)

## Outstanding requirements

Selectable multidimensional filters and before/after performance measurements at scale.

**Status** · Implemented in part. See the [full evidence matrix](../ASSESSMENT_EVIDENCE_MATRIX.md).

