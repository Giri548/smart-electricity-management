# PowerGrid – Smart Electricity Management System

A modern, responsive frontend web application for smart electricity management built with **HTML5, CSS3, JavaScript, Bootstrap 5, Bootstrap Icons, and Chart.js**.

## Features
- **Landing Page** with live grid telemetry simulation and contact form
- **Role-Based Auth** (Customer, Admin, Electricity Officer) using `localStorage` demo persistence
- **Customer Dashboard** with consumption charts, billing, invoice downloads, and outage reporting
- **Admin & Officer Dashboard** with live grid monitoring, billing management, outage dispatch, customer CRUD, and reports & analytics

## Run Locally
```bash
node server.js
```
Open `http://localhost:8080/` in your browser.

## Full-Stack Setup

1. Install Node.js dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and configure a MySQL database and JWT secret.
3. Run migrations when MySQL is available:
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
4. Start the application:
   ```bash
   npm run dev
   ```
5. Open `http://localhost:8080/`.

## API

- `GET /api/v1/health` - service and database health
- `POST /api/v1/auth/register` - customer registration
- `POST /api/v1/auth/login` - JWT login
- `GET /api/v1/auth/me` - current authenticated user
- `/api/v1/customers` - customer and meter APIs
- `/api/v1/bills` - bill and payment-status APIs
- `/api/v1/outages` - outage reporting and management APIs
- `/api/v1/grid` - simulated zone telemetry and analytics

The backend uses JWT bearer authentication and server-side role checks. Grid telemetry is simulated and payment endpoints only record status; no real payment is processed.

## Tests

```bash
npm test
npm run lint
```
