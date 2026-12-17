# Assessment 03 · ERP database design

## Objective

Model chart of accounts, journal entries, purchase orders, receipts, stock movements, sales orders, invoices, and financial periods.

## Learner implementation checklist

- [x] Implement the behavior described below in readable source.
- [x] Provide verification and demonstration instructions for the implemented behavior.
- [ ] Close the outstanding assessment requirements and capture their evidence.

## Implementation and business rules

PostgreSQL migrations, schema constraints, scoped keys, locked transaction paths, duplicate protection and SQL query plan evidence. See [implementation](../../database/001_core.sql), [transaction documentation](../../docs/architecture.md), [database design](../../docs/er-diagram.md), and [API contracts](../../docs/api/README.md) for applicable entities, input validation and error handling.

## Demonstration and acceptance

Start and seed the application using the [project README](../../README.md). Run `./scripts/test-all.ps1` and compare the user-visible result with the persisted record where applicable. The [master report](../17_final_submission/master_test_report.html) records executed checks and their results. Handbook acceptance remains open for the outstanding requirements.

## Evidence

- [Primary evidence](../03_database_design/postgresql-constraints-and-plan.log)
- [Supporting verification](../03_database_design/migrations.log)

## Outstanding requirements

Distinct requisition and receipt header tables, verified migration rollback and a large dataset plan comparison.

**Status** · Implemented in part. See the [full evidence matrix](../ASSESSMENT_EVIDENCE_MATRIX.md).

