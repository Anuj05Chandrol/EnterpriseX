# EnterpriseX API

The live Express specification is available at `/api/openapi.json` and Swagger UI at `/api/docs`. The exported contract, Postman collection and operation inventory are generated from the running API using `node scripts/contracts.mjs`. FastAPI exposes its service contract at `http://localhost:8000/openapi.json`.

Start a session with `POST /api/v1/auth/login` using the local seed credentials. Pass the returned access token as a Bearer token. Commands require an `Idempotency-Key` header. Keep the same key and request body when retrying a request whose outcome is unknown. See [workflow states](../architecture.md#transaction-boundaries).

Error bodies have a safe `error` message and a `requestId`. Record lists accept `limit`, `offset`, `q`, and `format=csv`. Dates for FastAPI reports are ISO 8601 and use inclusive boundaries. The Express report gateway extracts the permitted scope from the authenticated session.

For journal CSV import, send a JSON object with an integer reference and a CSV string. Use the header `account,debit,credit` and one nonzero amount per row. Amounts are nonnegative integer cents. The scope and reference identify the import.
