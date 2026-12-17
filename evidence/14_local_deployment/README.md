# Assessment 14 · ERP deployment

## Objective

Deploy modules locally with private networking, backups, monitoring and controlled migrations.

## Learner implementation checklist

- [x] Implement the behavior described below in readable source.
- [x] Provide verification and demonstration instructions for the implemented behavior.
- [ ] Close the outstanding assessment requirements and capture their evidence.

## Implementation and business rules

Loopback developer runtime, private container rehearsal, health/readiness probes and tested PostgreSQL backup restoration. See [implementation](../../docs/operations.md), [transaction documentation](../../docs/architecture.md), [database design](../../docs/er-diagram.md), and [API contracts](../../docs/api/README.md) for applicable entities, input validation and error handling.

## Demonstration and acceptance

Start and seed the application using the [project README](../../README.md). Run `./scripts/test-all.ps1` and compare the user-visible result with the persisted record where applicable. The [master report](../17_final_submission/master_test_report.html) records executed checks and their results. Handbook acceptance remains open for the outstanding requirements.

## Evidence

- [Primary evidence](../14_local_deployment/backup-restore.log)
- [Supporting verification](../14_local_deployment/live-service-verification.log)

## Outstanding requirements

Isolated staging profiles, persistent metrics and document/Redis recovery.

**Status** · Implemented in part. See the [full evidence matrix](../ASSESSMENT_EVIDENCE_MATRIX.md).

