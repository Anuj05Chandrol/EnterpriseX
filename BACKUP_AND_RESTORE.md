# Backup and restore

Run `$backup = .\scripts\backup.ps1` then `.\scripts\restore.ps1 -Backup $backup`. The restore creates a separate verification database and executes a query against the restored journal table. See the [latest verification log](evidence/14_local_deployment/backup-restore.log) and [operational runbook](docs/operations.md). Backups contain synthetic user and business records and stay in the ignored workspace data directory.
