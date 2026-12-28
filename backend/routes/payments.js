const express = require('express');
const crypto = require('crypto');
const { getPool } = require('../database/pool');
const { authenticate, authorizeRoles } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const pool = getPool();
    let query = `SELECT p.id, p.bill_id, b.public_code AS bill_code, b.customer_id,
                        p.status, p.recorded_by, p.recorded_at, p.created_at
                 FROM payments p JOIN bills b ON b.id = p.bill_id`;
    const params = [];
    if (req.user.role === 'customer') {
      query += ' JOIN customers c ON c.id = b.customer_id WHERE c.user_id = ?';
      params.push(req.user.sub);
    } else if (!['admin', 'officer'].includes(req.user.role)) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Insufficient role' } });
    }
    query += ' ORDER BY p.created_at DESC';
    const [payments] = await pool.execute(query, params);
    res.json({ payments, notice: 'Payment records are status records; this API does not transfer money' });
  } catch (error) {
    next(error);
  }
});

router.patch('/:billId/status', authorizeRoles('admin', 'officer'), async (req, res, next) => {
  const status = req.body.status;
  if (!['Not Paid', 'Recorded', 'Failed'].includes(status)) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid payment status' } });
  }

  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    const [bills] = await connection.execute('SELECT id FROM bills WHERE id = ? FOR UPDATE', [req.params.billId]);
    if (!bills.length) {
      await connection.rollback();
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Bill not found' } });
    }
    await connection.execute(
      `INSERT INTO payments (id, bill_id, status, recorded_by, recorded_at)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE status = VALUES(status), recorded_by = VALUES(recorded_by), recorded_at = VALUES(recorded_at)`,
      [crypto.randomUUID(), req.params.billId, status, req.user.sub, status === 'Recorded' ? new Date() : null]
    );
    await connection.execute(
      'UPDATE bills SET status = ?, paid_date = ? WHERE id = ?',
      [status === 'Recorded' ? 'Paid' : 'Pending', status === 'Recorded' ? new Date() : null, req.params.billId]
    );
    await connection.commit();
    res.json({ billId: req.params.billId, status, notice: 'Status recorded; no payment was processed' });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
});

module.exports = router;
