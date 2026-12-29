const express = require('express');
const crypto = require('crypto');

const { getPool } = require('../database/pool');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { finiteNumber } = require('../validators');

const router = express.Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const pool = getPool();
    let query = `SELECT o.*, z.name AS zone_name
                 FROM outages o LEFT JOIN grid_zones z ON z.id = o.zone_id`;
    const params = [];
    if (req.user.role === 'customer') {
      query += ' WHERE o.reported_by = ?';
      params.push(req.user.sub);
    } else if (!['admin', 'officer'].includes(req.user.role)) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Insufficient role' } });
    }
    query += ' ORDER BY o.reported_at DESC';
    const [rows] = await pool.execute(query, params);
    res.json({ outages: rows });
  } catch (error) {
    next(error);
  }
});

router.post('/', authorizeRoles('customer', 'admin', 'officer'), async (req, res, next) => {
  try {
    const area = String(req.body.area || '').trim();
    const reason = String(req.body.reason || '').trim();
    const zoneId = req.body.zoneId === undefined || req.body.zoneId === null
      ? null
      : String(req.body.zoneId).trim();
    const affectedCount = req.body.affectedCount === undefined ? 0 : Number(req.body.affectedCount);
    if (!area || !reason || area.length > 80 || reason.length > 255 ||
        finiteNumber(affectedCount, 'affectedCount') || !Number.isInteger(affectedCount)) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Valid area, reason, and non-negative integer affectedCount are required' } });
    }
    const id = crypto.randomUUID();
    const pool = getPool();
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      if (zoneId) {
        const [zones] = await connection.execute('SELECT id FROM grid_zones WHERE id = ? LIMIT 1', [zoneId]);
        if (!zones.length) {
          await connection.rollback();
          return res.status(404).json({ error: { code: 'ZONE_NOT_FOUND', message: 'Grid zone not found' } });
        }
      }
      await connection.execute(
        `INSERT INTO outages (id, public_code, zone_id, area, affected_count, reason, eta, status, reported_by)
         VALUES (?, ?, ?, ?, ?, ?, 'Pending Assessment', 'Reported', ?)`,
        [id, `OUT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`, zoneId, area, affectedCount, reason, req.user.sub]
      );
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
    res.status(201).json({ outageId: id, status: 'Reported' });
  } catch (error) {
    next(error);
  }
});

router.patch('/:id/status', authorizeRoles('admin', 'officer'), async (req, res, next) => {
  try {
    const status = String(req.body.status || '');
    if (!['Reported', 'In Progress', 'Resolved'].includes(status)) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid outage status' } });
    }
    const resolvedAt = status === 'Resolved' ? new Date() : null;
    const pool = getPool();
    const [result] = await pool.execute(
      'UPDATE outages SET status = ?, resolved_at = ? WHERE id = ?',
      [status, resolvedAt, req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Outage not found' } });
    res.json({ outageId: req.params.id, status });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
