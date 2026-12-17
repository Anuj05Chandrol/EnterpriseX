# Purchase-to-pay capstone

Run [capstone.ps1](../../scripts/capstone.ps1) against the seeded local PostgreSQL instance. The test creates a requisition, submits it, records manager approval, releases it, posts a partial receipt, then injects a failure after the first line of a multi-line receipt starts posting. It compares stock, movement and journal counts before and after. It then completes the receipt, matches a partial invoice, rejects duplicates, and allocates two simulated payments.

- [Capstone test log](purchase-to-pay.log)
- [Partial receipt in the browser](../07_cross_module_workflow/partial-receipt.png)
- [Paid invoice in the browser](../07_cross_module_workflow/paid-invoice.png)
- [Incident diagnostic evidence](../15_incident_simulation/fault-injection.json)

