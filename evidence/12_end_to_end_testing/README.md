# Assessment 12 · ERP end-to-end testing

## Objective

Test purchase-to-pay, order-to-cash, stock valuation, journal balance, duplicate prevention and transaction recovery.

## Learner implementation checklist

- [x] Implement the behavior described below in readable source.
- [x] Provide verification and demonstration instructions for the implemented behavior.
- [ ] Close the outstanding assessment requirements and capture their evidence.

## Implementation and business rules

Playwright purchase-to-pay and order-to-cash, role and integration UI checks, plus PostgreSQL tests for concurrent business commands. See [implementation](../../tests/e2e/purchase.spec.ts), [transaction documentation](../../docs/architecture.md), [database design](../../docs/er-diagram.md), and [API contracts](../../docs/api/README.md) for applicable entities, input validation and error handling.

## Demonstration and acceptance

Start and seed the application using the [project README](../../README.md). Run `./scripts/test-all.ps1` and compare the user-visible result with the persisted record where applicable. The [master report](../17_final_submission/master_test_report.html) records executed checks and their results. Handbook acceptance remains open for the outstanding requirements.

## Evidence

- [Primary evidence](../12_end_to_end_testing/playwright-browser-tests.log)
- [Supporting verification](../07_cross_module_workflow/postgresql-workflow-tests.log)

## Outstanding requirements

Broader negative browser scenarios and long-running concurrency tests.

**Status** · Implemented in part. See the [full evidence matrix](../ASSESSMENT_EVIDENCE_MATRIX.md).

