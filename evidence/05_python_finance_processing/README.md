# Assessment 05 · Python finance processing

## Objective

Implement journal validation, configurable tax calculations, reconciliation, financial exports, and deterministic report generation.

## Learner implementation checklist

- [x] Implement the behavior described below in readable source.
- [x] Provide verification and demonstration instructions for the implemented behavior.
- [ ] Close the outstanding assessment requirements and capture their evidence.

## Implementation and business rules

Pydantic journal/tax/reconciliation models, integer cents, authenticated CSV exports and deterministic examples. See [implementation](../../finance/main.py), [transaction documentation](../../docs/architecture.md), [database design](../../docs/er-diagram.md), and [API contracts](../../docs/api/README.md) for applicable entities, input validation and error handling.

## Demonstration and acceptance

Start and seed the application using the [project README](../../README.md). Run `./scripts/test-all.ps1` and compare the user-visible result with the persisted record where applicable. The [master report](../17_final_submission/master_test_report.html) records executed checks and their results. Handbook acceptance remains open for the outstanding requirements.

## Evidence

- [Primary evidence](../05_python_finance_processing/python-finance-tests.log)
- [Supporting verification](../06_fastapi_business_reporting/finance-benchmark.log)

## Outstanding requirements

Tax jurisdiction rules, richer statement export and additional test fixtures.

**Status** · Implemented in part. See the [full evidence matrix](../ASSESSMENT_EVIDENCE_MATRIX.md).

