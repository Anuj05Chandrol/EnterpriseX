# Known limitations

- The workflow uses a shared order record for the requisition, order and fulfillment states. Separate quotations, receipt header documents, order amendments and return workflows are outstanding. Credit notes cover allowances against unpaid balances.
- Inventory supports reservations, weighted average costing, adjustments and authorized transfers between same-organization warehouses with matching SKUs. Warehouse bin/location management and receipt quality review workflows are outstanding.
- Financial reports use a simplified chart and cash-flow grouping. Bank feeds, tax jurisdiction rules, richer statement formats, detailed department dashboard comparisons, Excel/PDF report exports and a closed-period reopen control are outstanding.
- Approval policy covers a configurable two-level threshold, manager limits and audit history. Arbitrary workflow levels, delegated approvals and automatic escalation are outstanding.
- Local integrations cover PDF attachments, accounting CSV import/export, mock vendor lookup and queued email fixtures. Job recovery is available through scoped API operations. External transport failure injection, advanced upload inspection and a browser recovery console are outstanding. Redis caching applies to reporting responses.
- Reports include date filtering and scoped aggregates. User-selectable department, warehouse, vendor and customer combinations and comparative load measurements on production-size data are outstanding.
- Browser verification covers purchase-to-pay, order-to-cash, accessible login/overview, module navigation and Swagger. Concurrency and fault handling have backend verification. Broad browser and load testing remain incomplete.
- Operations include a production build, loopback deployment rehearsal, migration verification and PostgreSQL backup restoration. Independent staging datasets, monitoring history, point-in-time recovery and Redis/document backup verification are outstanding.
- Incident tests inject or reject synthetic illegitimate data and verify invariants after rollback. The UI records diagnostics. A supervised workflow for repairing already committed discrepancies is outstanding.
- Dashboard data and test records are synthetic. Payment, vendor and email adapters are local simulations. Human review/sign-off, evidence videos and handbook-wide criterion sign-off remain outstanding.
