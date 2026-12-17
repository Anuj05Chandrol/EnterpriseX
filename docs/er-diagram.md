# Database relationships

```mermaid
erDiagram
  ORGANIZATIONS ||--o{ SCOPES : contains
  ORGANIZATIONS ||--o{ PERIODS : defines
  SCOPES ||--o{ USERS : assigns
  USERS ||--o{ SESSIONS : opens
  SCOPES ||--o{ PARTNERS : owns
  SCOPES ||--o{ PRODUCTS : owns
  PRODUCTS ||--|| STOCK : tracks
  PARTNERS ||--o{ ORDERS : receives
  ORDERS ||--o{ ORDER_LINES : contains
  PRODUCTS ||--o{ ORDER_LINES : references
  ORDERS ||--o{ APPROVALS : requires
  USERS ||--o{ APPROVALS : decides
  ORDER_LINES ||--o{ MOVEMENTS : produces
  ORDERS ||--o{ INVOICES : matches
  INVOICES ||--o{ INVOICE_LINES : lists
  PRODUCTS ||--o{ INVOICE_LINES : references
  INVOICES ||--o{ PAYMENTS : allocates
  PERIODS ||--o{ JOURNALS : includes
  JOURNALS ||--o{ JOURNAL_LINES : balances
  ACCOUNTS ||--o{ JOURNAL_LINES : classifies
  USERS ||--o{ AUDIT : changes
  USERS ||--o{ REQUESTS : retries
  SCOPES ||--o{ OUTBOX : publishes
  PARTNERS ||--o{ DOCUMENTS : attaches
  SCOPES ||--o| APPROVAL_POLICIES : configures
  SCOPES ||--o{ INCIDENT_RUNS : records
  PRODUCTS ||--o{ STOCK_EVENTS : adjusts
  INVOICES ||--o{ CREDIT_NOTES : credits
```

The authoritative definitions and indexes are in [database](../database). Composite scope keys protect order lines, products, stock, movements, invoices and vendor documents from mismatched references. Money is stored as integer cents. PostgreSQL checks prevent negative stock and over-allocation. Account and journal line references use database foreign keys. Migration hashes prevent accidental edits to numbered migrations already applied.
