# EnterpriseX architecture

```mermaid
flowchart LR
  Browser --> Next
  Next --> Express
  Express --> PG[(PostgreSQL)]
  Express --> FastAPI
  FastAPI --> PG
  Express --> Documents[(Local PDF storage)]
  PG --> Outbox[Outbox dispatcher]
  Outbox --> Redis[(Redis / BullMQ)]
  Redis --> Worker
  Worker --> Mail[(Local simulated email)]
```

Express owns write operations. FastAPI reads the same PostgreSQL database with a restricted database role and read-only transactions and performs deterministic calculations. The parameterized PostgreSQL driver and explicit SQL preserve visibility into row locks, deferred constraints and query plans. The Node service has no ORM dependency. Next.js forwards browser requests through a same-origin rewrite. Tokens live in frontend memory for the current page session.

## Transaction boundaries

A command claims its idempotency key, applies business changes, records audit history and persists its response in one transaction. The fingerprint binds the action and validated input. A replay returns the previous response. A changed payload with the same key returns a conflict.

Order progression locks the order row. Stock rows are locked or conditionally updated in ascending product order. Fulfillment adjusts stock, records an immutable accounting journal when value changes, updates quantities and records audit history before commit. Financial periods are locked during posting. Deferred balance constraints and journal append guards preserve accounting history. Invoice and payment uniqueness constraints cover duplicates with different idempotency keys. Manual journals can be offset by one linked reversal.

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> submitted: submit
  submitted --> submitted: first approval above threshold
  submitted --> rejected: reject
  submitted --> approved: required approval complete
  approved --> open: release
  open --> open: partial receipt or dispatch
  open --> fulfilled: fulfill remaining quantity
```

Purchase and sale use the same order structure. Purchase draft represents the requisition and release makes it an open purchase order. Sales release reserves inventory. Receipts and dispatches produce traceable movement rows per line. Invoices can post for accepted or dispatched quantities while the order is open or fulfilled. Payments post against invoice balances.

## Valuation and reporting

Stock carries integer units and total value in cents. Receipts add purchase cost. Dispatch allocates the outgoing share of current stock value with half-up rounding, and final dispatch absorbs remaining rounded value. The ledger uses inventory and receipt accrual for purchases, cost of goods sold and inventory for dispatch, receivables and revenue for sales, and cash and counterparty accounts for payments.

Revenue and expenses use posted sales and cost accounts. Gross and net profit match in this simplified chart. Cash uses posted debits less credits. Payables use the vendor payable account. Inventory valuation includes all accepted units in its scope. Consolidated reports aggregate by account, SKU, or order state over inclusive calendar dates.

Stock adjustments and transfers write signed stock events with balanced journals. A transfer retains inventory value across warehouses and uses a clearing account in both scopes. Credit notes apply a proportional tax allowance against the unpaid invoice balance and post immutable journals.

The outbox commits with order release. Redis jobs use the outbox ID and retry with exponential backoff. Local email fixtures use that same ID to avoid duplicate side effects. Administrators can inspect and retry failed jobs in their scope. Report responses use a fifteen-second Redis cache keyed by scope, domain, dates and format. Filesystem PDF metadata and content have compensation for common write failures. A process interruption between file write and database commit can leave an orphaned file.
