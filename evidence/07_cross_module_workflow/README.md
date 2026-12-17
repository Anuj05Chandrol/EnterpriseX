# Assessment 07 · Cross-module workflow engine

## Objective

Implement purchase approval, goods receipt, invoice matching, stock posting, journal posting, and safe rollback or compensation.

## Learner implementation checklist

- [x] Implement the behavior described below in readable source.
- [x] Provide verification and demonstration instructions for the implemented behavior.
- [ ] Close the outstanding assessment requirements and capture their evidence.

## Implementation and business rules

Locked order states, partial receipts, three-way quantity and price matching using the order price, atomic inventory/accounting posting, and payment allocation. See [implementation](../../api/workflow.ts), [transaction documentation](../../docs/architecture.md), [database design](../../docs/er-diagram.md), and [API contracts](../../docs/api/README.md) for applicable entities, input validation and error handling.

## Demonstration and acceptance

Start and seed the application using the [project README](../../README.md). Run `./scripts/test-all.ps1` and compare the user-visible result with the persisted record where applicable. The [master report](../17_final_submission/master_test_report.html) records executed checks and their results. Handbook acceptance remains open for the outstanding requirements.

## Evidence

- [Primary evidence](../07_cross_module_workflow/paid-invoice.png)
- [Supporting verification](../16_capstone/purchase-to-pay.log)

## Outstanding requirements

Separate receipt headers, amendments and returns or credits.

**Status** · Implemented in part. See the [full evidence matrix](../ASSESSMENT_EVIDENCE_MATRIX.md).

