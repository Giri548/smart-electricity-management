const express = require('express');
const { rateLimit } = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const env = require('../config/env');
const { getPool } = require('../database/pool');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many unsuccessful login attempts. Please wait before trying again.'
    }
  }
});

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

router.post('/register', async (req, res, next) => {
  try {
    if (!env.jwtSecret) throw Object.assign(new Error('Authentication is not configured'), { status: 500, code: 'SERVER_CONFIGURATION' });

    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const phone = String(req.body.phone || '').trim();
    const area = String(req.body.area || '').trim();
    const type = String(req.body.type || 'Residential').trim();
    const password = String(req.body.password || '');

    if (!name || name.length > 120 || !email || !phone || phone.length > 32 || !area || area.length > 80) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Name, email, phone, and area are required' } });
    }
    if (!validateEmail(email)) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'A valid email address is required' } });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Password must be at least 8 characters' } });
    }

    const pool = getPool();
    const [existing] = await pool.execute('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
    if (existing.length) {
      return res.status(409).json({ error: { code: 'EMAIL_EXISTS', message: 'An account with this email already exists' } });
    }

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const userId = crypto.randomUUID();
      const customerId = crypto.randomUUID();
      const meterId = crypto.randomUUID();
      const passwordHash = await bcrypt.hash(password, 12);
      const publicCode = `CUST-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      const meterNumber = `MTR-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

      await connection.execute(
        'INSERT INTO users (id, email, password_hash, role, name) VALUES (?, ?, ?, ?, ?)',
        [userId, email, passwordHash, 'customer', name]
      );
      await connection.execute(
        `INSERT INTO customers
          (id, user_id, public_code, name, email, phone, address, area, customer_type, status, monthly_units, joined_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active', 0, CURDATE())`,
        [customerId, userId, publicCode, name, email, phone, `${area}, Smart City`, area, type]
      );
      await connection.execute(
        'INSERT INTO meters (id, customer_id, meter_number, status, installed_at) VALUES (?, ?, ?, ?, CURDATE())',
        [meterId, customerId, meterNumber, 'Active']
      );

      await connection.commit();
      const token = jwt.sign({ sub: userId, role: 'customer', email }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
      return res.status(201).json({
        token,
        user: { id: userId, email, name, role: 'customer', customerId }
      });
    } catch (error) {
      await connection.rollback();
      if (error.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ error: { code: 'EMAIL_EXISTS', message: 'An account with this email already exists' } });
      }
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    return next(error);
  }
});

router.post('/login', loginLimiter, async (req, res, next) => {
  try {
    if (!env.jwtSecret) throw Object.assign(new Error('Authentication is not configured'), { status: 500, code: 'SERVER_CONFIGURATION' });

    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const role = String(req.body.role || '').trim();

    if (!email || !password || !['customer', 'admin', 'officer'].includes(role)) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Email, password, and role are required' } });
    }

    const pool = getPool();
    const [rows] = await pool.execute(
      'SELECT id, email, password_hash, role, name, is_active FROM users WHERE email = ? AND role = ? LIMIT 1',
      [email, role]
    );
    const user = rows[0];
    if (!user || !user.is_active || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email, password, or role' } });
    }

    let customerId = null;
    let employeeId = null;
    if (role === 'customer') {
      const [customers] = await pool.execute('SELECT id FROM customers WHERE user_id = ? LIMIT 1', [user.id]);
      customerId = customers[0]?.id || null;
    } else {
      const [employees] = await pool.execute('SELECT id FROM employees WHERE user_id = ? LIMIT 1', [user.id]);
      employeeId = employees[0]?.id || null;
    }

    const token = jwt.sign({ sub: user.id, role: user.role, email: user.email }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
    return res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        customerId,
        employeeId
      }
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/me', authenticate, (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
