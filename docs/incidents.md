# Incident simulation and recovery

| Case | Trigger in local verification | Diagnosis and correction | Prevention |
| --- | --- | --- | --- |
| Ledger imbalance | Try to commit a journal with one debit line | Commit rejects the journal. Retry the command with a matching credit. For a valid manual journal with the wrong business value, post a linked reversal. | Deferred journal balance trigger and immutable history |
| Duplicate invoice | Retry using the same partner reference with another idempotency key | Look up the existing invoice and reconcile remaining matched quantities before retrying. | Partner/reference uniqueness and row locks |
| Incorrect stock valuation | Inject a synthetic quantity/value drift within a test transaction | Compare the stock row with signed movement totals, then roll back the injected change. | Locked valuation updates in the same transaction as movements |
| Partial workflow completion | Inject a fulfilled order with outstanding quantities, or fail the second line after the first line posts | Compare fulfillment against order lines and verify that receipt, stock, and postings roll back. | Order lock, quantity checks and atomic transaction |
| Missing inventory journal | Insert a synthetic valued movement without a linked journal within a test transaction | Compare valued movements with journals by source and source ID, then roll back the injection. | Receipt or dispatch writes movement and journal together |

The verification suite records before, during and after diagnostic counts. For a real discrepancy in a local database, take a backup before diagnosis and retain the original audit records. The application has diagnostic history and preventive constraints. Repair work for a pre-existing persistent discrepancy requires an approved corrective transaction or a verified restore.
