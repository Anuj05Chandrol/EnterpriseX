# Demo roles and scope

| Role | Main writes |
| --- | --- |
| Procurement | Vendors, purchase orders, requisition submission, release, vendor documents |
| Warehouse | Products, receipts and dispatch |
| Sales | Customers, sales orders, submission and release |
| Finance | Invoices, payments, journals, reversals, period closing, second-level approvals and diagnostics |
| Manager | First-level approvals within the account limit |
| Administrator | Scoped module commands, scoped user activation and approval limits, threshold configuration |

Each user is assigned to one organization, branch, department and warehouse tuple. Queries and writes bind the tuple from the active server-side session. There is no request-supplied target scope for ordinary users. Main demo accounts use tuple 1. The `east` and `other` synthetic accounts exercise different branch and organization boundaries. Finance can close a period for its own organization.

The default second-level threshold is 500,000 cents and the seeded manager limit is 10,000,000 cents. A larger order requires manager approval followed by finance approval, with an explicit administrator override. Disabling a user revokes current sessions. Refresh token replay revokes the affected session.
