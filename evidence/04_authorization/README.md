# Assessment 04 · ERP authorization

## Objective

Implement organization, branch, department, warehouse, and module-level access with approval limits and audit history.

## Learner implementation checklist

- [x] Implement the behavior described below in readable source.
- [x] Provide verification and demonstration instructions for the implemented behavior.
- [ ] Close the outstanding assessment requirements and capture their evidence.

## Implementation and business rules

Six scoped roles, access management, JWT sessions, token rotation and replay revocation, role and limit tests. See [implementation](../../docs/permissions.md), [transaction documentation](../../docs/architecture.md), [database design](../../docs/er-diagram.md), and [API contracts](../../docs/api/README.md) for applicable entities, input validation and error handling.

## Demonstration and acceptance

Start and seed the application using the [project README](../../README.md). Run `./scripts/test-all.ps1` and compare the user-visible result with the persisted record where applicable. The [master report](../17_final_submission/master_test_report.html) records executed checks and their results. Handbook acceptance remains open for the outstanding requirements.

## Evidence

- [Role matrix](../../docs/permissions.md)
- [Supporting verification](../07_cross_module_workflow/postgresql-workflow-tests.log)

## Outstanding requirements

Multi-scope delegation, isolated branch versus warehouse tests, and broader security review.

**Status** · Implemented in part. See the [full evidence matrix](../ASSESSMENT_EVIDENCE_MATRIX.md).

