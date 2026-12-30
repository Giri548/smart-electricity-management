# PowerGrid Backend

Standalone Express REST API for the PowerGrid frontend. This backend is separate from the root static frontend server:

- Frontend: `http://localhost:8080` (`node server.js` from the repository root)
- API: `http://localhost:3000` (`npm start` from `backend/`)
- API prefix: `/api/v1`

The frontend API client defaults to `http://localhost:3000/api/v1`. A deployment can set `window.PG_API_BASE_URL` before loading `frontend/assets/js/api.js`.

## Requirements

- Node.js 20 or later
- MySQL 8.0 or later

## Install and configure

From the repository root:

```powershell
Set-Location backend
npm ci
Copy-Item .env.example .env
```

Edit `backend/.env` and set `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, and a strong, random `JWT_SECRET` (at least 32 random bytes). Set `CORS_ORIGIN` to the exact frontend origin; multiple origins may be comma-separated. The local example allows both `http://localhost:8080` and `http://127.0.0.1:8080`; keep only the origins actually used by your frontend.

To enter MySQL credentials in a local masked PowerShell prompt and create a protected `.env` without printing the password, run `.\configure-local-env.ps1` from `backend/`. The script refuses to overwrite an existing `.env`.

The database account needs permission to create/use the configured database and create tables. For example, a DBA can provision a local account with:

```sql
CREATE DATABASE powergrid CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'powergrid_app'@'localhost' IDENTIFIED BY 'replace-this-password';
GRANT ALL PRIVILEGES ON powergrid.* TO 'powergrid_app'@'localhost';
```

Configure matching values in `.env`. Run the versioned, non-destructive schema migrations:

```powershell
npm run db:migrate
```

Inspect existing table names and column definitions before migrating:

```powershell
npm run db:inspect
```

The migration runner only issues `CREATE DATABASE IF NOT EXISTS` and `CREATE TABLE IF NOT EXISTS`; review the inspection output for existing tables with incompatible definitions before applying it.

Optionally set `SEED_DEMO_PASSWORD` to a strong password of at least 12 characters in `.env` and create repeatable demo records:

To enter it locally without echoing it, run `.\configure-seed-password.ps1` from `backend/`. It refuses to replace an existing seed password.

```powershell
npm run db:seed
```

The seeder never stores plaintext passwords. It hashes the supplied seed password for newly inserted accounts. Existing rows are never updated; duplicate keys are no-ops. Do not use a demo seed in production.

## Start and validate

```powershell
npm start
```

For development with automatic restart, use `npm run dev`. The API listens on `PORT` (default `3000`).

```powershell
npm test
npm run test:db
npm run lint
```

Health check: `GET http://localhost:3000/api/v1/health`. It reports `databaseReady: false` when the database is not configured or unavailable.

## Security and behavior

- Passwords use bcrypt hashes; JWT signing requires `JWT_SECRET`.
- API role checks are enforced on the server for `customer`, `admin`, and `officer`.
- Customer-specific readings, bills, payments, outages, meters, and consumption are scoped to the authenticated user in database queries.
- CORS allows only configured origins (requests without an `Origin` header are allowed for tools and server-to-server callers).
- Grid data returned by the API is labeled simulated; no real sensor source is integrated.
- Bill/payment status endpoints only record status; they do not process or transfer money.
- Clients must send `Authorization: Bearer <token>` to authenticated endpoints.

See [API.md](./docs/API.md) for routes and payloads.
