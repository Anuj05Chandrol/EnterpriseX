# Troubleshooting

- Connection refused at 4000 or 8000. Check the service error log in `.data/logs` and restart the affected process from the project root.
- Docker socket access denied. Use the installed Docker Desktop session with permission to access its Linux container engine. Review `docker info` and make sure the project database is healthy.
- Login rejected after editing `.env.local`. The seed step preserves existing passwords. Use the password generated for the seeded local accounts.
- Browser binary missing. Set `PLAYWRIGHT_BROWSERS_PATH` to `$PWD/.tools/playwright` before installing or running Playwright.
- Port conflict. Identify the owner before changing processes. The frontend rewrite uses Express port 4000, and the report gateway uses FastAPI port 8000 by default.
- Receipt rejected. Confirm that the order is open and that accepted plus rejected units fit the remaining order quantity.
- Posting rejected. Check the current fiscal period and whether the invoice reference already exists.
- Reporting unavailable. Run setup and restart Express and FastAPI so the current reporting credentials are loaded. Inspect the HTTP status and the local FastAPI log.
- Compose upgrade. Inspect a prospective migration locally and verify a fresh backup before updating production-like rehearsal data.
