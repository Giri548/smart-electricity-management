const express = require('express');
const crypto = require('crypto');
const { getPool } = require('../database/pool');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { validDate, finiteNumber } = require('../validators');

const router = express.Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const pool = getPool();
    let query = `SELECT e.id, e.customer_id, c.public_code AS customer_code, e.meter_id,
                        e.period_start, e.period_end, e.units_kwh
                 FROM electricity_consumption e JOIN customers c ON c.id = e.customer_id`;
    const params = [];
    if (req.user.role === 'customer') {
      query += ' WHERE c.user_id = ?';
      params.push(req.user.sub);
    } else if (!['admin', 'officer'].includes(req.user.role)) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Insufficient role' } });
    } else if (req.query.customerId) {
      query += ' WHERE e.customer_id = ?';
      params.push(req.query.customerId);
    }
    query += ' ORDER BY e.period_start DESC LIMIT 500';
    const [consumption] = await pool.execute(query, params);
    res.json({ consumption });
  } catch (error) {
    next(error);
  }
});

router.post('/', authorizeRoles('admin', 'officer'), async (req, res, next) => {
  try {
    const { customerId, meterId, periodStart, periodEnd, unitsKwh } = req.body;
    const unitsError = finiteNumber(unitsKwh, 'unitsKwh');
    const today = new Date().toISOString().slice(0, 10);
    if (!customerId || !meterId || !validDate(periodStart) || !validDate(periodEnd) ||
        periodEnd < periodStart || periodEnd > today || unitsError) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: unitsError || 'Valid customer, meter, non-future dates, and non-negative units are required' }
      });
    }
    const pool = getPool();
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [meters] = await connection.execute(
        `SELECT m.id FROM meters m
         JOIN customers c ON c.id = m.customer_id
         WHERE m.id = ? AND m.customer_id = ? AND m.status = 'Active' AND c.status = 'Active'
         LIMIT 1`,
        [meterId, customerId]
      );
      if (!meters.length) {
        await connection.rollback();
        return res.status(400).json({ error: { code: 'METER_CUSTOMER_MISMATCH', message: 'Active meter does not belong to the supplied active customer' } });
      }
      const [overlaps] = await connection.execute(
        `SELECT id FROM electricity_consumption
         WHERE meter_id = ? AND period_start <= ? AND period_end >= ?
         LIMIT 1 FOR UPDATE`,
        [meterId, periodEnd, periodStart]
      );
      if (overlaps.length) {
        await connection.rollback();
        return res.status(409).json({ error: { code: 'CONSUMPTION_PERIOD_EXISTS', message: 'A consumption period overlaps this meter period' } });
      }
      const id = crypto.randomUUID();
      await connection.execute(
        `INSERT INTO electricity_consumption
         (id, customer_id, meter_id, period_start, period_end, units_kwh)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [id, customerId, meterId, periodStart, periodEnd, unitsKwh]
      );
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
    res.status(201).json({ consumptionId: id });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
