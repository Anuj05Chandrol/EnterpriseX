# Local deployment

Use [development startup](README.md) and the [operational runbook](docs/operations.md). The [container rehearsal](scripts/container-rehearsal.ps1) builds and starts all app images on the private Compose network and probes readiness and web forwarding. Its temporary containers have no published host ports. The developer services continue to serve on loopback.

PostgreSQL and Redis persist with project-local bind mounts. The application override also binds document and simulated-email output to workspace directories.
