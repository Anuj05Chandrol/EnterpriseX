# Technology decisions

Next.js provides the browser shell and same-origin forwarding. TypeScript and Zod validate the business API. Express coordinates database commands and publishes the contract. TanStack Query handles request state, React Hook Form handles sign-in, Lucide provides navigation icons, Recharts renders operational counts, and Tailwind provides the CSS pipeline.

PostgreSQL is the source of truth. Direct parameterized SQL allows explicit locks, transactional idempotency and database-level accounting checks. FastAPI uses independently scoped report credentials and read-only transactions. PostgreSQL report statements have bounded execution time. Synthetic reports use deterministic integer math. BullMQ handles retryable local notification jobs.

The repository shares one Node lockfile between the UI, API and worker and pins Python dependencies for reproducibility. The application uses loopback host bindings for development. Docker app services communicate over their Compose network and expose application ports on loopback only when launched as regular services.
