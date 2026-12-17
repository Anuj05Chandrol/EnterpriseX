# Assessment 09 · Docker ERP infrastructure

## Objective

Containerize modules, PostgreSQL, Redis and workers with dependency health checks, private networking, and persistent data.

## Learner implementation checklist

- [x] Implement the behavior described below in readable source.
- [x] Provide verification and demonstration instructions for the implemented behavior.
- [ ] Close the outstanding assessment requirements and capture their evidence.

## Implementation and business rules

Workspace root Compose binds, PostgreSQL/Redis health checks, non-root app images and a no-published-port container rehearsal. See [implementation](../../docker-compose.app.yml), [transaction documentation](../../docs/architecture.md), [database design](../../docs/er-diagram.md), and [API contracts](../../docs/api/README.md) for applicable entities, input validation and error handling.

## Demonstration and acceptance

Start and seed the application using the [project README](../../README.md). Run `./scripts/test-all.ps1` and compare the user-visible result with the persisted record where applicable. The [master report](../17_final_submission/master_test_report.html) records executed checks and their results. Handbook acceptance remains open for the outstanding requirements.

## Evidence

- [Primary evidence](../09_docker_infrastructure/container-health.log)
- [Supporting verification](../09_docker_infrastructure/container-rehearsal.log)

## Outstanding requirements

Isolated staging data, restart recovery testing and expanded health checks.

**Status** · Implemented in part. See the [full evidence matrix](../ASSESSMENT_EVIDENCE_MATRIX.md).

