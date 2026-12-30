const express = require('express');
const crypto = require('crypto');
const { getPool } = require('../database/pool');
const { authenticate, authorizeRoles } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

router.get('/', authorizeRoles('admin', 'officer'), async (req, res, next) => {
  try {
    const pool = getPool();
    let query = `SELECT a.id, a.outage_id, o.public_code AS outage_code, a.officer_id,
                        u.name AS officer_name, a.status, a.assigned_at, a.completed_at
                 FROM outage_assignments a
                 JOIN outages o ON o.id = a.outage_id
                 JOIN users u ON u.id = a.officer_id`;
    const params = [];
    if (req.user.role === 'officer') {
      query += ' WHERE a.officer_id = ?';
      params.push(req.user.sub);
    }
    query += ' ORDER BY a.assigned_at DESC';
    const [assignments] = await pool.execute(query, params);
    res.json({ assignments });
  } catch (error) {
    next(error);
  }
});

router.post('/', authorizeRoles('admin'), async (req, res, next) => {
  try {
    const { outageId, officerId } = req.body;
    if (!outageId || !officerId) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'outageId and officerId are required' } });
    }
    const pool = getPool();
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [outages] = await connection.execute('SELECT id FROM outages WHERE id = ? LIMIT 1', [outageId]);
      if (!outages.length) {
        await connection.rollback();
        return res.status(404).json({ error: { code: 'OUTAGE_NOT_FOUND', message: 'Outage not found' } });
      }
      const [officers] = await connection.execute(
        'SELECT id FROM users WHERE id = ? AND role = ? AND is_active = TRUE LIMIT 1',
        [officerId, 'officer']
      );
      if (!officers.length) {
        await connection.rollback();
        return res.status(400).json({ error: { code: 'INVALID_OFFICER', message: 'An active officer account is required' } });
      }
      const [existing] = await connection.execute(
        'SELECT id FROM outage_assignments WHERE outage_id = ? AND officer_id = ? LIMIT 1',
        [outageId, officerId]
      );
      if (existing.length) {
        await connection.rollback();
        return res.status(409).json({ error: { code: 'ASSIGNMENT_EXISTS', message: 'This officer is already assigned to the outage' } });
      }
      const id = crypto.randomUUID();
      await connection.execute(
        'INSERT INTO outage_assignments (id, outage_id, officer_id) VALUES (?, ?, ?)',
        [id, outageId, officerId]
      );
      await connection.commit();
      res.status(201).json({ assignmentId: id, status: 'Assigned' });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    next(error);
  }
});

router.patch('/:id/status', authorizeRoles('admin', 'officer'), async (req, res, next) => {
  try {
    const status = req.body.status;
    if (!['Assigned', 'In Progress', 'Completed'].includes(status)) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid assignment status' } });
    }
    const pool = getPool();
    const [result] = await pool.execute(
      `UPDATE outage_assignments SET status = ?, completed_at = ?
       WHERE id = ? AND (? = 'admin' OR officer_id = ?)`,
      [status, status === 'Completed' ? new Date() : null, req.params.id, req.user.role, req.user.sub]
    );
    if (!result.affectedRows) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Assignment not found' } });
    res.json({ assignmentId: req.params.id, status });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
