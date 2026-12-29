const express = require('express');
const crypto = require('crypto');
const { getPool } = require('../database/pool');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { requiredString } = require('../validators');

const router = express.Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const pool = getPool();
    let query = `SELECT m.id, m.customer_id, m.meter_number, m.status, m.installed_at
                 FROM meters m JOIN customers c ON c.id = m.customer_id`;
    const params = [];
    if (req.user.role === 'customer') {
      query += ' WHERE c.user_id = ?';
      params.push(req.user.sub);
    } else if (!['admin', 'officer'].includes(req.user.role)) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Insufficient role' } });
    }
    query += ' ORDER BY m.created_at DESC';
    const [meters] = await pool.execute(query, params);
    res.json({ meters });
  } catch (error) {
    next(error);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const [rows] = await getPool().execute(
      `SELECT m.id, m.customer_id, m.meter_number, m.status, m.installed_at
       FROM meters m JOIN customers c ON c.id = m.customer_id
       WHERE m.id = ? AND (? <> 'customer' OR c.user_id = ?) LIMIT 1`,
      [req.params.id, req.user.role, req.user.sub]
    );
    if (!rows.length) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Meter not found' } });
    if (!['customer', 'admin', 'officer'].includes(req.user.role)) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Insufficient role' } });
    }
    res.json({ meter: rows[0] });
  } catch (error) {
    next(error);
  }
});

router.post('/', authorizeRoles('admin'), async (req, res, next) => {
  try {
    const { customerId, meterNumber } = req.body;
    const meterError = requiredString(meterNumber, 'meterNumber', 32);
    if (!customerId || meterError) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: meterError || 'customerId is required' } });
    }
    const pool = getPool();
    const [customers] = await pool.execute(
      'SELECT id FROM customers WHERE id = ? AND status = ? LIMIT 1',
      [customerId, 'Active']
    );
    if (!customers.length) {
      return res.status(404).json({ error: { code: 'CUSTOMER_NOT_FOUND', message: 'Active customer not found' } });
    }
    const id = crypto.randomUUID();
    await getPool().execute(
      'INSERT INTO meters (id, customer_id, meter_number, status, installed_at) VALUES (?, ?, ?, ?, CURDATE())',
      [id, customerId, meterNumber.trim(), 'Active']
    );
    res.status(201).json({ meter: { id, customerId, meterNumber: meterNumber.trim(), status: 'Active' } });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: { code: 'METER_EXISTS', message: 'Meter number already exists' } });
    }
    next(error);
  }
});

router.patch('/:id/status', authorizeRoles('admin'), async (req, res, next) => {
  try {
    const status = req.body.status;
    if (!['Active', 'Inactive', 'Maintenance'].includes(status)) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid meter status' } });
    }
    const [result] = await getPool().execute('UPDATE meters SET status = ? WHERE id = ?', [status, req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Meter not found' } });
    res.json({ meterId: req.params.id, status });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
