const express = require('express');
const crypto = require('crypto');

const { getPool } = require('../database/pool');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { userOwnsCustomer } = require('../models/ownership');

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

    const setClause = fields.map(field => `${field} = ?`).join(', ');
    const values = fields.map(field => req.body[field]);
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
    if (!meterNumber || meterNumber.length > 32) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'meterNumber must be a non-empty string of at most 32 characters' } });
    }
    const pool = getPool();
    const [customers] = await pool.execute(
      'SELECT id FROM customers WHERE id = ? AND status = ? LIMIT 1',
      [req.params.id, 'Active']
    );
    if (!customers.length) {
      return res.status(404).json({ error: { code: 'CUSTOMER_NOT_FOUND', message: 'Active customer not found' } });
    }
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
