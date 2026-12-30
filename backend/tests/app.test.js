process.env.JWT_SECRET = 'test-only-secret-with-enough-length';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../app');
const env = require('../config/env');
const { closePool, getPool } = require('../database/pool');

describe('PowerGrid application', () => {
  afterAll(async () => {
    await closePool();
  });

  test('GET /api/v1/health returns service status', async () => {
    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    expect(response.body.service).toBe('powergrid-api');
  });

  test('health check accurately reports database readiness', async () => {
    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body.database).toBe(env.databaseConfigured ? 'connected' : 'not_configured');
    expect(response.body.databaseReady).toBe(env.databaseConfigured);
  });

  test('CORS allows the configured frontend origin and rejects other origins', async () => {
    const allowed = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:8080');
    const denied = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'https://untrusted.example');

    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:8080');
    expect(denied.status).toBe(403);
    expect(denied.body.error.code).toBe('CORS_ORIGIN_DENIED');
  });

  test('unknown API route returns JSON 404', async () => {
    const response = await request(app).get('/api/v1/missing');
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  test('malformed JSON returns a clear 400 response', async () => {
    const response = await request(app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_JSON');
  });

  test('auth login validates required fields before database access', async () => {
    const response = await request(app).post('/api/v1/auth/login').send({});

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('auth me rejects a missing bearer token', async () => {
    const response = await request(app).get('/api/v1/auth/me');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  test.each([
    ['invalid', 'not.a.valid.jwt'],
    ['expired', jwt.sign(
      { sub: 'user-1', role: 'customer', email: 'customer@example.com' },
      process.env.JWT_SECRET,
      { expiresIn: -1 }
    )]
  ])('auth me rejects an %s bearer token', async (_label, token) => {
    const response = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_TOKEN');
  });

  test('customer API requires authentication', async () => {
    const response = await request(app).get('/api/v1/customers');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  test('bill API requires authentication', async () => {
    const response = await request(app).get('/api/v1/bills');
    expect(response.status).toBe(401);
  });

  test('outage API requires authentication', async () => {
    const response = await request(app).get('/api/v1/outages');
    expect(response.status).toBe(401);
  });

  test('grid API requires authentication', async () => {
    const response = await request(app).get('/api/v1/grid/zones');
    expect(response.status).toBe(401);
  });

  test('new API modules are mounted', async () => {
    const resources = [
      '/api/v1/users',
      '/api/v1/meters',
      '/api/v1/readings',
      '/api/v1/consumption',
      '/api/v1/payments',
      '/api/v1/assignments',
      '/api/v1/activities',
      '/api/v1/dashboard/summary'
    ];
    for (const resource of resources) {
      const response = await request(app).get(resource);
      expect(response.status).not.toBe(404);
    }
  });

  test('authorization uses the current database role instead of a stale JWT role', async () => {
    const token = jwt.sign(
      { sub: 'customer-1', role: 'admin', email: 'customer@example.com' },
      process.env.JWT_SECRET
    );
    const execute = jest.spyOn(getPool(), 'execute')
      .mockResolvedValue([[{ role: 'customer', is_active: 1 }]]);
    let response;
    try {
      response = await request(app)
        .get('/api/v1/grid/zones')
        .set('Authorization', `Bearer ${token}`);
    } finally {
      execute.mockRestore();
    }

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  test.each([
    ['inactive account', [{ role: 'customer', is_active: 0 }]],
    ['deleted account', []]
  ])('auth me rejects a valid token for a %s', async (_label, users) => {
    const token = jwt.sign(
      { sub: 'user-1', role: 'customer', email: 'customer@example.com' },
      process.env.JWT_SECRET
    );
    const execute = jest.spyOn(getPool(), 'execute').mockResolvedValue([users]);
    let response;
    try {
      response = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${token}`);
    } finally {
      execute.mockRestore();
    }

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_TOKEN');
  });

  test('reading validation rejects missing data before database access', async () => {
    const token = jwt.sign(
      { sub: 'officer-1', role: 'officer', email: 'officer@example.com' },
      process.env.JWT_SECRET
    );
    const execute = jest.spyOn(getPool(), 'execute')
      .mockResolvedValue([[{ role: 'officer', is_active: 1 }]]);
    let response;
    try {
      response = await request(app)
        .post('/api/v1/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({});
    } finally {
      execute.mockRestore();
    }

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('readings pagination rejects invalid limit values', async () => {
    const token = jwt.sign(
      { sub: 'admin-1', role: 'admin', email: 'admin@example.com' },
      process.env.JWT_SECRET
    );
    const response = await request(app)
      .get('/api/v1/readings?limit=101')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('customer update rejects invalid fields before database access', async () => {
    const token = jwt.sign(
      { sub: 'admin-1', role: 'admin', email: 'admin@example.com' },
      process.env.JWT_SECRET
    );
    const response = await request(app)
      .put('/api/v1/customers/customer-1')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: 'not-an-email', monthly_units: -1, status: 'Unknown' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('reading validation rejects future dates before database access', async () => {
    const token = jwt.sign(
      { sub: 'officer-1', role: 'officer', email: 'officer@example.com' },
      process.env.JWT_SECRET
    );
    const response = await request(app)
      .post('/api/v1/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ meterId: 'meter-1', readingKwh: 100, readingDate: '2099-12-31' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('assignment creation requires outage and officer identifiers', async () => {
    const token = jwt.sign(
      { sub: 'admin-1', role: 'admin', email: 'admin@example.com' },
      process.env.JWT_SECRET
    );
    const response = await request(app)
      .post('/api/v1/assignments')
      .set('Authorization', `Bearer ${token}`)
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('bill creation rejects an invalid billing period before database access', async () => {
    const token = jwt.sign(
      { sub: 'admin-1', role: 'admin', email: 'admin@example.com' },
      process.env.JWT_SECRET
    );
    const response = await request(app)
      .post('/api/v1/bills')
      .set('Authorization', `Bearer ${token}`)
      .send({
        customerId: 'customer-1',
        billingMonth: '2026-13',
        units: 100,
        rate: 2,
        amount: 200,
        dueDate: '2027-01-31'
      });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
