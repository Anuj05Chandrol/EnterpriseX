# Security

- Scrypt password hashing and per-user salts. Access tokens use HS256, a short lifetime, audience verification and active-session checks. Refresh tokens are stored as hashes and rotated.
- Login rate limiting applies per running API process. Revoked sessions fail on protected routes. The local browser stores the current session in memory.
- Role checks and tenant tuple checks run in the API. The reporting database identity can read report inputs and has no rights to user and session tables or order updates.
- SQL values use bound parameters. Document uploads are limited by body size, filename and PDF signature checks. Files are served as attachments with random storage names.
- Audit records are append-only through PostgreSQL triggers and use request IDs. API error responses omit internal stacks. CSV export guards spreadsheet formulas.
- See [permissions](docs/permissions.md), [dependency audit](evidence/11_local_ci_cd/npm-audit.json) and [boundary tests](evidence/07_cross_module_workflow/postgresql-workflow-tests.log).

The implementation is designed for a synthetic-data local environment. Express uses the database owner credential for the transactional core. Privileged database access, shared seeded credentials, simple document validation and local-only authentication and recovery controls require further work for broader use.
