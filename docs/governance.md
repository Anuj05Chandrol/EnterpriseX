# Local governance

Changes land through a reviewed local integration branch when local Git governance is in use. The domain owner reviews behavior, and a second reviewer approves schema changes. Suggested ownership appears in [CODEOWNERS.example](../CODEOWNERS.example). Keep scope, accounting and operations approvals recorded with their associated change.

| Area | Review owner | Additional review |
| --- | --- | --- |
| Browser and accessibility | Frontend owner | Domain owner |
| Procurement, sales, warehouse | ERP workflow owner | Finance owner |
| Ledger and reports | Finance owner | Database owner |
| Security and infrastructure | Platform owner | Data owner |

## Schema review template

- Change ID, author and scope
- New numbered migration, integrity constraints and affected data
- Compatibility and lock impact
- Synthetic migration and rollback or forward-fix verification
- Named approval and date
- Backup and restore evidence

Apply numbered migrations in order. Preserve already applied SQL. Use expand, migrate and contract for incompatible changes. Before cutover, take a backup and record restore verification.

Tag releases locally using semantic versioning if a local Git repository exists. The local release checklist is migration verification, test and build reports, backup verification, sign-off and archived release notes. Example release notes for version 1.0.0 cover procurement, inventory posting, order-to-cash and scoped audit history. Review records remain pending until a human reviewer approves the change.
