# Assessment 15 · ERP incident simulation

## Objective

Diagnose ledger imbalance, duplicate invoices, stock valuation drift, partial workflows and inconsistent module data.

## Learner implementation checklist

- [x] Implement the behavior described below in readable source.
- [x] Provide verification and demonstration instructions for the implemented behavior.
- [ ] Close the outstanding assessment requirements and capture their evidence.

## Implementation and business rules

Diagnostic runs recorded in PostgreSQL, five incident checks, failed commits and duplicate rejection, and transactional synthetic issue injection. See [implementation](../../docs/incidents.md), [transaction documentation](../../docs/architecture.md), [database design](../../docs/er-diagram.md), and [API contracts](../../docs/api/README.md) for applicable entities, input validation and error handling.

## Demonstration and acceptance

Start and seed the application using the [project README](../../README.md). Run `./scripts/test-all.ps1` and compare the user-visible result with the persisted record where applicable. The [master report](../17_final_submission/master_test_report.html) records executed checks and their results. Handbook acceptance remains open for the outstanding requirements.

## Evidence

- [Primary evidence](../15_incident_simulation/fault-injection.json)
- [Supporting verification](../15_incident_simulation/persisted-invariants.json)

## Outstanding requirements

Recovery workflow for already committed corruption and individual incident screenshots.

**Status** · Implemented in part. See the [full evidence matrix](../ASSESSMENT_EVIDENCE_MATRIX.md).

