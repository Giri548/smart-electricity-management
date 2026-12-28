# Module 9: Security Checklist for Production

Before deploying PowerGrid with a live backend:

- Replace `localStorage` auth with server-side JWT or session cookies.
- Hash all passwords using `bcrypt` or `argon2`.
- Enforce role-based authorization checks on every API endpoint.
- Validate and sanitize all user inputs server-side.
- Serve the application exclusively over HTTPS.
