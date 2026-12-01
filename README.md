# SmartSpend AI

SmartSpend AI is a student budget manager with a React SPA, a Java 17 Spring Boot API, and MySQL 8. It plans daily spending after bills, emergency reserves, and funded savings goals. The app uses INR and defaults to the Asia/Kolkata time zone.

## Screenshots

<img width="1521" height="710" alt="SmartSpend dashboard" src="https://github.com/user-attachments/assets/af88f67d-5075-4841-bd57-e876719f4aa3" />

<img width="1513" height="713" alt="Daily Goals" src="https://github.com/user-attachments/assets/70211125-7f34-42b8-804a-93a4c42a93f3" />

<img width="1502" height="711" alt="Healthy Sawaps" src="https://github.com/user-attachments/assets/99480de5-4cfd-46e8-8882-c3e9d4beb14e" />

<img width="1510" height="712" alt="Spending Simulator" src="https://github.com/user-attachments/assets/1bde7c89-656d-4c6e-b979-290e64669385" />


## Quick start with Docker

1. Copy `.env.example` to `.env`. Supply separate random values for `DB_PASSWORD`, `MYSQL_ROOT_PASSWORD`, and `JWT_SECRET`. Generate a JWT secret with `openssl rand -hex 32`.
2. Run `docker compose up --build -d` from the project directory.
3. Open <http://localhost:8088>. Register, create the current month's budget, and add a purchase. `WEB_PORT` controls the local web port.
4. Run `docker compose logs -f backend` to inspect startup or configuration issues. Flyway creates the tables and swap rules on startup. The database volume persists across normal restarts.

## Develop locally

- On Windows, open backend/pom.xml in IntelliJ as a Maven project. Create an empty smartspend database in MySQL, then set DB_USER, DB_PASSWORD, and JWT_SECRET in the environment used by IntelliJ’s Maven runner. Run spring-boot:run from the Maven panel so Flyway can create the tables. Check http://localhost:8080/api/health for {"status":"up"}.

- Install Java 17 with a compiler, Maven 3.9+, Node 22+, and MySQL 8.
- Create an empty `smartspend` database and an application account with privileges on that schema. Review `database/schema.sql` in MySQL Workbench. Flyway applies the versioned migrations in `database/` to the empty database on startup.
- Export the variables in `backend/.env.example` with local values. Spring reads environment variables directly. If using an env file, load it in your shell or IDE before starting Spring.
- Run `mvn -f backend/pom.xml spring-boot:run`.
- In `frontend/`, run `npm ci`, then `npm run dev`. Open <http://localhost:5173>. The Vite server proxies `/api` to <http://localhost:8080>. Set `API_PROXY_TARGET` at startup for another port, or set `VITE_API_URL` to an explicit API base URL. Configure backend `APP_ORIGIN` for a separate browser origin.
- For optional demo data, register `demo@example.test` on a local instance and execute `database/sample_data.sql` in MySQL Workbench. It seeds the disposable account if it has no budget for the current month.

## Configure AI

Set `AI_API_KEY` on the backend to enable the OpenAI-compatible chat completion provider. `AI_BASE_URL` includes the API version prefix. Set `AI_MODEL` to an available model. Expense text and category labels are sent when preparing an AI draft. Swap explanations and spending insights send the rule or report facts used for that request. Interaction logs store request type and status without raw input.

The app derives expense amounts from the text before calling the model and requires user confirmation for all drafts. With no key or a failed provider request, draft parsing and food swap suggestions use labeled rules, and report insights show calculated facts. The provider is optional for all core budget operations.

## Verify

- `mvn -f backend/pom.xml test` checks rounding, daily allowances, insufficient balance, month-end boundaries, and AI request handling.
- `npm --prefix frontend run build` builds the production frontend.
- `python3 scripts/smoke_test.py` runs authenticated HTTP checks against the local development API. For Compose, use `SMARTSPEND_API=http://localhost:8088/api python3 scripts/smoke_test.py`. It creates two disposable accounts and leaves their test records in the database. Run with no AI key for deterministic assertions.
- See [API documentation](docs/API_DOCUMENTATION.md) for request formats and a Postman workflow.

## Deploy

Use the Compose topology or build the API jar and web bundle separately. Serve the SPA with a fallback to `index.html`, proxy `/api` to Spring, and terminate HTTPS at your ingress. Keep MySQL and Spring on a private network, inject credentials from your deployment platform, and back up MySQL before schema changes. For production at scale, configure gateway rate limits for auth and AI requests, database monitoring, and provider spend limits.

[Architecture](docs/ARCHITECTURE.md) · [Database design](docs/DATABASE_DESIGN.md) · [Development progress](DEVELOPMENT_PROGRESS.md)
