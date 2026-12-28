const express = require('express');
const crypto = require('crypto');

const { getPool } = require('../database/pool');
const { authenticate, authorizeRoles } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const pool = getPool();
    let query = `
      SELECT b.id, b.public_code, b.customer_id, c.name AS customer_name,
             b.billing_month, b.units, b.rate, b.amount, b.due_date, b.status, b.paid_date
      FROM bills b JOIN customers c ON c.id = b.customer_id`;
    const params = [];

    if (req.user.role === 'customer') {
      query += ' WHERE c.user_id = ?';
      params.push(req.user.sub);
    } else if (!['admin', 'officer'].includes(req.user.role)) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Insufficient role' } });
    }
    query += ' ORDER BY b.created_at DESC';

    const [rows] = await pool.execute(query, params);
    res.json({ bills: rows });
  } catch (error) {
    next(error);
  }
});

router.post('/', authorizeRoles('admin'), async (req, res, next) => {
  try {
    const { customerId, billingMonth, units, rate, amount, dueDate } = req.body;
    if (!customerId || !billingMonth || units === undefined || rate === undefined || amount === undefined || !dueDate) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Customer, month, units, rate, amount, and due date are required' } });
    }
    const id = crypto.randomUUID();
    await getPool().execute(
      `INSERT INTO bills
        (id, public_code, customer_id, billing_month, units, rate, amount, due_date, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`,
      [id, `INV-${billingMonth.replace(/\s+/g, '-')}-${String(Date.now()).slice(-4)}`, customerId, billingMonth, units, rate, amount, dueDate]
    );
    res.status(201).json({ billId: id });
  } catch (error) {
    next(error);
  }
});

router.patch('/:id/status', authorizeRoles('admin', 'officer'), async (req, res, next) => {
  try {
    const status = String(req.body.status || '');
    if (!['Pending', 'Paid', 'Overdue'].includes(status)) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Status must be Pending, Paid, or Overdue' } });
    }
    const pool = getPool();
    const paidDate = status === 'Paid' ? new Date().toISOString().slice(0, 10) : null;
    const [result] = await pool.execute(
      'UPDATE bills SET status = ?, paid_date = ? WHERE id = ?',
      [status, paidDate, req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Bill not found' } });
    await pool.execute(
      `INSERT INTO payments (id, bill_id, status, recorded_by, recorded_at)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE status = VALUES(status), recorded_by = VALUES(recorded_by), recorded_at = VALUES(recorded_at)`,
      [crypto.randomUUID(), req.params.id, status === 'Paid' ? 'Recorded' : 'Not Paid', req.user.sub, status === 'Paid' ? new Date() : null]
    );
    res.json({ billId: req.params.id, status, notice: 'Status recorded; no real payment was processed' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
