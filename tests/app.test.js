process.env.JWT_SECRET = 'test-only-secret-with-enough-length';

const request = require('supertest');
const app = require('../src/app');

describe('PowerGrid application', () => {
  test('GET /api/v1/health returns service status', async () => {
    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    expect(response.body.service).toBe('powergrid-api');
  });

  test('GET / serves the existing frontend', async () => {
    const response = await request(app).get('/');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/html/);
  });

  test('unknown API route returns JSON 404', async () => {
    const response = await request(app).get('/api/v1/missing');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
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
});
