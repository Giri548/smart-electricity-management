# Module 1: System Architecture Overview

PowerGrid – Smart Electricity Management System is organized into modular frontend components:

- **Landing Portal (`frontend/index.html`)**: Public introduction, simulated live grid telemetry, feature overview, and support contact form.
- **Auth Module (`frontend/auth.html`)**: Role-based sign-in for Customers, Admins, and Electricity Officers plus new customer registration.
- **Customer Dashboard (`frontend/customer-dashboard.html`)**: Personal kWh consumption tracking, billing history, invoice downloads, and outage reporting.
- **Admin & Officer Command Center (`frontend/admin-dashboard.html`)**: City-wide analytics, live zone monitoring, billing management, outage dispatch, and customer CRUD.
- **Static Server (`server.js`)**: Zero-dependency Node.js HTTP server serving `frontend/` on port `8080`.
