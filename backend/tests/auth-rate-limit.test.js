const request = require('supertest');
const app = require('../app');

describe('login attempt throttling', () => {
  test('limits unsuccessful login requests and returns a clear 429 response', async () => {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const response = await request(app).post('/api/v1/auth/login').send({});
      expect(response.status).toBe(400);
    }

    const limited = await request(app).post('/api/v1/auth/login').send({});

    expect(limited.status).toBe(429);
    expect(limited.body.error.code).toBe('RATE_LIMITED');
  });
});
