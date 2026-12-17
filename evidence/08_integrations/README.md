# Assessment 08 · ERP integrations

## Objective

Integrate email, document storage, vendor mock and accounting export or import formats with validation and retries.

## Learner implementation checklist

- [x] Implement the behavior described below in readable source.
- [x] Provide verification and demonstration instructions for the implemented behavior.
- [ ] Close the outstanding assessment requirements and capture their evidence.

## Implementation and business rules

Local PDF storage, scoped vendor mock, balanced CSV import, idempotency, and BullMQ notifications with backoff. See [implementation](../../api/integrations.ts), [transaction documentation](../../docs/architecture.md), [database design](../../docs/er-diagram.md), and [API contracts](../../docs/api/README.md) for applicable entities, input validation and error handling.

## Demonstration and acceptance

Start and seed the application using the [project README](../../README.md). Run `./scripts/test-all.ps1` and compare the user-visible result with the persisted record where applicable. The [master report](../17_final_submission/master_test_report.html) records executed checks and their results. Handbook acceptance remains open for the outstanding requirements.

## Evidence

- [Primary evidence](../08_integrations/local-mail.json)
- [Supporting verification](../07_cross_module_workflow/postgresql-workflow-tests.log)

## Outstanding requirements

Transport timeout tests, advanced upload inspection, independent file backup and a browser recovery console.

**Status** · Implemented in part. See the [full evidence matrix](../ASSESSMENT_EVIDENCE_MATRIX.md).

