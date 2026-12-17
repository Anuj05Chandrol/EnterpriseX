# Assessment 02 · ERP backend architecture

## Objective

Implement domain-separated APIs and services for procurement, inventory, sales, invoicing, finance, approvals and reporting.

## Learner implementation checklist

- [x] Implement the behavior described below in readable source.
- [x] Provide verification and demonstration instructions for the implemented behavior.
- [ ] Close the outstanding assessment requirements and capture their evidence.

## Implementation and business rules

Versioned Express commands and records, typed validation, request IDs, safe error handling, pagination and transaction locks. See [implementation](../../api/server.ts), [transaction documentation](../../docs/architecture.md), [database design](../../docs/er-diagram.md), and [API contracts](../../docs/api/README.md) for applicable entities, input validation and error handling.

## Demonstration and acceptance

Start and seed the application using the [project README](../../README.md). Run `./scripts/test-all.ps1` and compare the user-visible result with the persisted record where applicable. The [master report](../17_final_submission/master_test_report.html) records executed checks and their results. Handbook acceptance remains open for the outstanding requirements.

## Evidence

- [Primary evidence](../02_backend_architecture/api-evidence/requests.json)
- [Supporting verification](../07_cross_module_workflow/postgresql-workflow-tests.log)

## Outstanding requirements

Advanced filters, formal per-module repository decomposition and an extended endpoint contract suite.

**Status** · Implemented in part. See the [full evidence matrix](../ASSESSMENT_EVIDENCE_MATRIX.md).

