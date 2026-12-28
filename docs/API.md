# PowerGrid API

Base URL: `/api/v1`

## Authentication

Send authenticated requests with `Authorization: Bearer <token>`.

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
  "password": "password123",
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

## Bills

- `GET /bills` - customer sees own bills; admin/officer see all
- `POST /bills` - admin
- `PATCH /bills/:id/status` - admin/officer records bill status

Payment-status updates are status records only and do not process real payments.

## Outages

- `GET /outages` - customer sees own reports; admin/officer see all
- `POST /outages` - customer, admin, or officer
- `PATCH /outages/:id/status` - admin or officer

## Grid

- `GET /grid/zones` - admin/officer; returns `telemetryType: "simulated"`
- `POST /grid/telemetry` - admin/officer; simulated telemetry input
- `GET /grid/analytics` - admin/officer
