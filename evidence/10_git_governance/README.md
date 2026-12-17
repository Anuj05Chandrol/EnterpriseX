# Assessment 10 · Git and domain governance

## Objective

Use ownership rules, protected branches, reviewed schema changes, release tagging and migration sequencing.

## Learner implementation checklist

- [x] Implement the behavior described below in readable source.
- [x] Provide verification and demonstration instructions for the implemented behavior.
- [ ] Close the outstanding assessment requirements and capture their evidence.

## Implementation and business rules

Local owner map and approval procedures, migration checksums, review template and sample release notes. See [implementation](../../docs/governance.md), [transaction documentation](../../docs/architecture.md), [database design](../../docs/er-diagram.md), and [API contracts](../../docs/api/README.md) for applicable entities, input validation and error handling.

## Demonstration and acceptance

Start and seed the application using the [project README](../../README.md). Run `./scripts/test-all.ps1` and compare the user-visible result with the persisted record where applicable. The [master report](../17_final_submission/master_test_report.html) records executed checks and their results. Handbook acceptance remains open for the outstanding requirements.

## Evidence

- [Ownership example](../../CODEOWNERS.example)
- [Supporting verification](../03_database_design/migrations.log)

## Outstanding requirements

Actual human change approvals and branch protection enforcement evidence.

**Status** · Implemented in part. See the [full evidence matrix](../ASSESSMENT_EVIDENCE_MATRIX.md).

