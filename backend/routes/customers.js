const express = require('express');
const crypto = require('crypto');

const { getPool } = require('../database/pool');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { userOwnsCustomer } = require('../models/ownership');
const { requiredString, validEmail, finiteNumber } = require('../validators');

const router = express.Router();

router.use(authenticate);

router.get('/', authorizeRoles('admin', 'officer'), async (req, res, next) => {
  try {
    const [rows] = await getPool().execute(
      `SELECT id, public_code, name, email, phone, address, area, customer_type,
              status, monthly_units, joined_at
       FROM customers ORDER BY created_at DESC`
    );
    res.json({ customers: rows });
  } catch (error) {
    next(error);
  }
});

router.post('/', authorizeRoles('admin'), async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const phone = String(req.body.phone || '').trim();
    const area = String(req.body.area || '').trim();
    const type = String(req.body.type || 'Residential').trim();
    const status = String(req.body.status || 'Active');

    if (!name || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        !phone || phone.length > 32 || !area || area.length > 80 ||
        !['Active', 'Inactive'].includes(status)) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Valid name, email, phone, area, and status are required' } });
    }

    const pool = getPool();
    const id = crypto.randomUUID();
    await pool.execute(
      `INSERT INTO customers
        (id, public_code, name, email, phone, address, area, customer_type, status, monthly_units, joined_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, CURDATE())`,
      [id, `CUST-${crypto.randomUUID().slice(0, 8).toUpperCase()}`, name, email, phone, `${area}, Smart City`, area, type, status]
    );
    res.status(201).json({ customer: { id, name, email, phone, area, type, status } });
  } catch (error) {
    next(error);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const pool = getPool();
    if (req.user.role === 'customer' && !(await userOwnsCustomer(pool, req.user.sub, req.params.id))) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'You cannot access another customer' } });
    }
    if (!['admin', 'officer'].includes(req.user.role) && req.user.role !== 'customer') {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Insufficient role' } });
    }

    const [rows] = await pool.execute('SELECT * FROM customers WHERE id = ? LIMIT 1', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Customer not found' } });
    res.json({ customer: rows[0] });
  } catch (error) {
    next(error);
  }
});

router.put('/:id', authorizeRoles('admin'), async (req, res, next) => {
  try {
    const allowed = ['name', 'email', 'phone', 'address', 'area', 'customer_type', 'status', 'monthly_units'];
    const fields = allowed.filter(field => req.body[field] !== undefined);
    if (!fields.length) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'No supported fields supplied' } });
    }

    for (const field of fields) {
      let error = null;
      if (field === 'name') error = requiredString(req.body.name, 'name', 120);
      if (field === 'email') {
        error = validEmail(req.body.email)
          ? (String(req.body.email).trim().length > 255 ? 'email must be at most 255 characters' : null)
          : 'email must be a valid email address';
      }
      if (field === 'phone') error = requiredString(req.body.phone, 'phone', 32);
      if (field === 'address') error = requiredString(req.body.address, 'address', 255);
      if (field === 'area') error = requiredString(req.body.area, 'area', 80);
      if (field === 'customer_type') error = requiredString(req.body.customer_type, 'customer_type', 32);
      if (field === 'status' && !['Active', 'Inactive'].includes(req.body.status)) {
        error = 'status must be Active or Inactive';
      }
      if (field === 'monthly_units') error = finiteNumber(req.body.monthly_units, 'monthly_units');
      if (error) {
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: error } });
      }
    }

    const setClause = fields.map(field => `${field} = ?`).join(', ');
    const values = fields.map(field => {
      if (field === 'email') return String(req.body[field]).trim().toLowerCase();
      if (field === 'monthly_units') return Number(req.body[field]);
      if (typeof req.body[field] === 'string') return req.body[field].trim();
      return req.body[field];
    });
    const [result] = await getPool().execute(`UPDATE customers SET ${setClause} WHERE id = ?`, [...values, req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Customer not found' } });
    res.json({ customerId: req.params.id, updated: fields });
  } catch (error) {
    next(error);
  }
});

router.get('/:id/meters', async (req, res, next) => {
  try {
    const pool = getPool();
    if (req.user.role === 'customer' && !(await userOwnsCustomer(pool, req.user.sub, req.params.id))) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'You cannot access another customer' } });
    }
    const [rows] = await pool.execute(
      'SELECT id, meter_number, status, installed_at FROM meters WHERE customer_id = ?',
      [req.params.id]
    );
    res.json({ meters: rows });
  } catch (error) {
    next(error);
  }
});

router.post('/:id/meters', authorizeRoles('admin'), async (req, res, next) => {
  try {
    const meterNumber = String(req.body.meterNumber || '').trim();
    if (!meterNumber) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'meterNumber is required' } });
    const id = crypto.randomUUID();
    await getPool().execute(
      'INSERT INTO meters (id, customer_id, meter_number, status, installed_at) VALUES (?, ?, ?, ?, CURDATE())',
      [id, req.params.id, meterNumber, 'Active']
    );
    res.status(201).json({ meter: { id, meterNumber, status: 'Active' } });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: { code: 'METER_EXISTS', message: 'Meter number already exists' } });
    }
    next(error);
  }
});

router.get('/:id/consumption', async (req, res, next) => {
  try {
    const pool = getPool();
    if (req.user.role === 'customer' && !(await userOwnsCustomer(pool, req.user.sub, req.params.id))) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'You cannot access another customer' } });
    }
    const [rows] = await pool.execute(
      `SELECT period_start, period_end, units_kwh
       FROM electricity_consumption
       WHERE customer_id = ?
       ORDER BY period_start DESC
       LIMIT 24`,
      [req.params.id]
    );
    res.json({ consumption: rows });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
