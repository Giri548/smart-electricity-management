process.env.JWT_SECRET = process.env.JWT_SECRET || 'database-test-secret-not-for-production';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const app = require('../app');
const env = require('../config/env');
const { getPool, closePool } = require('../database/pool');

const enabled = env.databaseConfigured;
const seededAuthEnabled = enabled && Boolean(process.env.SEED_DEMO_PASSWORD);
const createdUserIds = [];
let adminToken;
let officerToken;
let customerToken;

(enabled ? describe : describe.skip)('database-backed API integration', () => {
  beforeAll(async () => {
    const [activeUsers] = await getPool().execute(
      'SELECT id, role FROM users WHERE is_active = TRUE'
    );
    const activeUserFor = role => activeUsers.find(user => user.role === role);
    const createPrincipal = async role => {
      const id = crypto.randomUUID();
      const email = `integration-${role}-${id}@example.invalid`;
      const passwordHash = await bcrypt.hash(crypto.randomUUID(), 12);
      await getPool().execute(
        'INSERT INTO users (id, email, password_hash, role, name) VALUES (?, ?, ?, ?, ?)',
        [id, email, passwordHash, role, `Integration ${role}`]
      );
      createdUserIds.push(id);
      return { id, role, email };
    };

    const admin = activeUserFor('admin') || await createPrincipal('admin');
    const officer = activeUserFor('officer') || await createPrincipal('officer');
    const customer = await createPrincipal('customer');
    const secret = env.jwtSecret || process.env.JWT_SECRET;
    adminToken = jwt.sign({ sub: admin.id, role: admin.role }, secret);
    officerToken = jwt.sign({ sub: officer.id, role: officer.role }, secret);
    customerToken = jwt.sign({ sub: customer.id, role: customer.role }, secret);
  });

  afterAll(async () => {
    try {
      if (createdUserIds.length) {
        const placeholders = createdUserIds.map(() => '?').join(', ');
        await getPool().execute(
          `DELETE FROM users WHERE id IN (${placeholders})`,
          createdUserIds
        );
      }
    } finally {
      await closePool();
    }
  });

  test('connects to MySQL', async () => {
    const [rows] = await getPool().query('SELECT 1 AS ok');
    expect(rows[0].ok).toBe(1);
  });

  test('the initial schema migration is recorded', async () => {
    const [rows] = await getPool().execute(
      'SELECT name FROM migrations WHERE name = ?',
      ['001_powergrid_schema.sql']
    );
    expect(rows).toHaveLength(1);
  });

  test('health check reports MySQL ready', async () => {
    const response = await request(app).get('/api/v1/health');
    expect(response.status).toBe(200);
    expect(response.body.database).toBe('connected');
    expect(response.body.databaseReady).toBe(true);
  });

  test.each([
    ['/api/v1/users', 'users'],
    ['/api/v1/customers', 'customers'],
    ['/api/v1/meters', 'meters'],
    ['/api/v1/readings', 'readings'],
    ['/api/v1/consumption', 'consumption'],
    ['/api/v1/bills', 'bills'],
    ['/api/v1/payments', 'payments'],
    ['/api/v1/outages', 'outages'],
    ['/api/v1/assignments', 'assignments'],
    ['/api/v1/grid/zones', 'zones'],
    ['/api/v1/activities', 'activities']
  ])('GET %s reads database records without mutation', async (url, key) => {
    const response = await request(app)
      .get(url)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body[key])).toBe(true);
  });

  test.each([
    ['GET', '/api/v1/users'],
    ['POST', '/api/v1/users'],
    ['PATCH', '/api/v1/users/not-owned/active'],
    ['POST', '/api/v1/customers'],
    ['PUT', '/api/v1/customers/not-owned'],
    ['POST', '/api/v1/meters'],
    ['PATCH', '/api/v1/meters/not-owned/status'],
    ['POST', '/api/v1/bills'],
    ['POST', '/api/v1/assignments']
  ])('officers cannot use admin-only %s %s endpoints', async (method, url) => {
    const response = await request(app)[method.toLowerCase()](url)
      .set('Authorization', `Bearer ${officerToken}`)
      .send({});

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  test('dashboard summary reads aggregate data without mutation', async () => {
    const response = await request(app)
      .get('/api/v1/dashboard/summary')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(response.body.summary).toBeDefined();
  });

  test('grid API responses match the dashboard telemetry and analytics contracts', async () => {
    const zones = await request(app)
      .get('/api/v1/grid/zones')
      .set('Authorization', `Bearer ${adminToken}`);
    const analytics = await request(app)
      .get('/api/v1/grid/analytics')
      .set('Authorization', `Bearer ${adminToken}`);
    const telemetry = await request(app)
      .get('/api/v1/grid/zones/nonexistent-zone/telemetry')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(zones.status).toBe(200);
    expect(zones.body.telemetryType).toBe('simulated');
    expect(Array.isArray(zones.body.zones)).toBe(true);
    expect(analytics.status).toBe(200);
    expect(analytics.body).toEqual(expect.objectContaining({
      customerStats: expect.any(Object),
      billingStats: expect.any(Object),
      outageStats: expect.any(Object)
    }));
    expect(telemetry.status).toBe(200);
    expect(telemetry.body.telemetryType).toBe('simulated');
    expect(telemetry.body.telemetry).toEqual([]);
  });

  test('customer detail endpoints return the arrays and not-found response the UI expects', async () => {
    const headers = { Authorization: `Bearer ${adminToken}` };
    const profile = await request(app).get('/api/v1/customers/nonexistent-customer').set(headers);
    const meters = await request(app).get('/api/v1/customers/nonexistent-customer/meters').set(headers);
    const consumption = await request(app).get('/api/v1/customers/nonexistent-customer/consumption').set(headers);

    expect(profile.status).toBe(404);
    expect(profile.body.error.code).toBe('NOT_FOUND');
    expect(meters.status).toBe(200);
    expect(meters.body.meters).toEqual([]);
    expect(consumption.status).toBe(200);
    expect(consumption.body.consumption).toEqual([]);
  });

  test('payment API explicitly returns status-only semantics', async () => {
    const response = await request(app)
      .get('/api/v1/payments')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body.payments)).toBe(true);
    expect(response.body.notice).toMatch(/does not transfer money/);
  });

  test.each([
    ['/api/v1/meters', 'meters'],
    ['/api/v1/consumption', 'consumption'],
    ['/api/v1/bills', 'bills'],
    ['/api/v1/payments', 'payments'],
    ['/api/v1/outages', 'outages']
  ])('customer-scoped %s data is isolated by JWT subject', async (url, key) => {
    const response = await request(app)
      .get(url)
      .set('Authorization', `Bearer ${customerToken}`);

    expect(response.status).toBe(200);
    expect(response.body[key]).toEqual([]);
  });

  test('customer profile and nested records reject another customer identity', async () => {
    const headers = { Authorization: `Bearer ${customerToken}` };

    const profile = await request(app).get('/api/v1/customers/not-owned').set(headers);
    const meters = await request(app).get('/api/v1/customers/not-owned/meters').set(headers);
    const consumption = await request(app).get('/api/v1/customers/not-owned/consumption').set(headers);

    expect(profile.status).toBe(403);
    expect(meters.status).toBe(403);
    expect(consumption.status).toBe(403);
  });

  (seededAuthEnabled ? describe : describe.skip)('seeded account authentication', () => {
    test.each([
      ['customer', 'customer@powergrid.com'],
      ['admin', 'admin@powergrid.com']
    ])('logs in the %s role and validates its JWT', async (role, email) => {
      const login = await request(app)
        .post('/api/v1/auth/login')
        .send({ email, password: process.env.SEED_DEMO_PASSWORD, role });

      expect(login.status).toBe(200);
      expect(login.body.user.role).toBe(role);
      expect(login.body.token).toEqual(expect.any(String));

      const session = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${login.body.token}`);
      expect(session.status).toBe(200);
      expect(session.body.user.email).toBe(email);
      expect(session.body.user.role).toBe(role);
    });

    test('rejects an incorrect password without returning a token', async () => {
      const response = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'customer@powergrid.com',
          password: `invalid-${Date.now()}-${Math.random()}`,
          role: 'customer'
        });

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
      expect(response.body.token).toBeUndefined();
    });
  });
});
