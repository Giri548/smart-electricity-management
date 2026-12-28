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

Edit `backend/.env` and set `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, and a strong, random `JWT_SECRET` (at least 32 random bytes). Set `CORS_ORIGIN` to the exact frontend origin; multiple origins may be comma-separated.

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

Optionally set `SEED_DEMO_PASSWORD` to a strong password of at least 12 characters in `.env` and create the repeatable demo accounts/data:

```powershell
npm run db:seed
```

The seeder never stores plaintext passwords. It sets all seeded demo account passwords to `SEED_DEMO_PASSWORD`; do not use a demo seed in production.

## Start and validate

```powershell
npm start
```

For development with automatic restart, use `npm run dev`. The API listens on `PORT` (default `3000`).

```powershell
npm test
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
