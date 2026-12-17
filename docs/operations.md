# Local operations

| Mode | Application | Data |
| --- | --- | --- |
| Development | Host processes via PowerShell | PostgreSQL and Redis Compose with workspace binds |
| Container rehearsal | Optional Compose override | Same development stores unless a separate project and separate bind paths are provided |

Check `http://127.0.0.1:4000/ready` for PostgreSQL readiness and `http://127.0.0.1:8000/health` for FastAPI process health. Review `.data/logs` for startup, request and job events. A request ID links the API response and audit history.

Keep Docker Desktop running with access to the Linux engine. Use `docker compose --env-file .env.local ps` to check health and `docker compose --env-file .env.local exec -T redis redis-cli ping` to check Redis. If a loopback port is in use, inspect the owner before starting the conflicting service. Configure corresponding client and database URLs together when changing ports.

For a migration, take a backup, add a new numbered SQL file, run setup and check readiness. The runner uses a transaction and PostgreSQL advisory lock around migration history. Restore verification loads the backup into a newly named temporary database, checks restored journals and removes that verification database. Filesystem documents and Redis state require separate recovery. Keep backup SQL under `.data/backups` because it includes local synthetic account and session records.

Use the Incident diagnostics screen to run read-only checks of journals, inventory movement totals, fulfillment completeness and duplicate invoices. The suite injects stock/workflow faults inside a transaction and rolls them back. See [incident response](incidents.md) for interpretations.

Run the complete test pipeline with `.\scripts\test-all.ps1`. Container build and restart rehearsal require a separate local run. Validate the merged configuration using `docker compose --env-file .env.local -f docker-compose.yml -f docker-compose.app.yml config --quiet`. Run `.\scripts\setup.ps1` before optional application containers to apply schema and seed data.
