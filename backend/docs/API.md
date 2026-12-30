# PowerGrid API

Base URL: `http://localhost:3000/api/v1`

## Authentication

Send authenticated requests with `Authorization: Bearer <token>`. Every request checks that the account still exists and is active; deactivated accounts are rejected, and authorization uses the account's current database role.

`POST /auth/login` permits up to 10 unsuccessful requests per client IP in a 15-minute window. Successful logins do not count. Further attempts receive `429 RATE_LIMITED`.

### Health

`GET /health`

Returns service status and database readiness.

### Register

`POST /auth/register`

```json
{
  "name": "Customer Name",
  "phone": "+91 90000 00000",
  "email": "customer@example.com",
  "area": "North Zone",
  "type": "Residential",
  "password": "minimum-8-characters"
}
```

### Login

`POST /auth/login`

```json
{
  "email": "customer@powergrid.com",
  "password": "<password configured for the seeded account>",
  "role": "customer"
}
```

### Current User

`GET /auth/me`

## Customers

- `GET /customers` - admin and officer
- `POST /customers` - admin
- `GET /customers/:id` - owner, admin, or officer
- `PUT /customers/:id` - admin
- `GET /customers/:id/meters` - owner, admin, or officer
- `POST /customers/:id/meters` - admin
- `GET /customers/:id/consumption` - owner, admin, or officer

## Users

- `GET /users` - admin only; password hashes are never returned
- `POST /users` - admin only; provisions an admin or officer account
- `PATCH /users/:id/active` - admin only

## Meters and readings

- `GET /meters` - customers see their own meters; admin/officer see all
- `GET /meters/:id` - owner, admin, or officer
- `POST /meters` and `PATCH /meters/:id/status` - admin only
- `GET /readings` - customer-scoped or staff list
- `POST /readings` - admin/officer; readings cannot decrease from the previous reading
- `GET /consumption` - customer-scoped or staff list
- `POST /consumption` - admin/officer

## Bills

- `GET /bills` - customer sees own bills; admin/officer see all
- `POST /bills` - admin
- `PATCH /bills/:id/status` - admin/officer records bill status
- `GET /payments` - customer sees own records; admin/officer see all
- `PATCH /payments/:billId/status` - admin/officer records payment status

Payment-status updates are status records only and do not process real payments.

## Outages

- `GET /outages` - customer sees own reports; admin/officer see all
- `POST /outages` - customer, admin, or officer
- `PATCH /outages/:id/status` - admin or officer
- `GET /assignments` - admin/officer; officers see their assignments
- `POST /assignments` - admin assigns an active officer
- `PATCH /assignments/:id/status` - admin or assigned officer

## Grid

- `GET /grid/zones` - admin/officer; returns `telemetryType: "simulated"`
- `POST /grid/telemetry` - admin/officer; simulated telemetry input
- `GET /grid/zones/:zoneId/telemetry` - admin/officer
- `GET /grid/analytics` - admin/officer

## Activity and dashboard

- `GET /activities` - customer sees own activity; admin/officer see all
- `POST /activities` - admin/officer records an activity event
- `GET /dashboard/summary` - customer-scoped or staff dashboard statistics
