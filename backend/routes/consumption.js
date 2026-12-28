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
    if (!customerId || !meterId || !validDate(periodStart) || !validDate(periodEnd) ||
        periodEnd < periodStart || unitsError) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: unitsError || 'Valid customer, meter, dates, and non-negative units are required' }
      });
    }
    const [meters] = await getPool().execute(
      'SELECT id FROM meters WHERE id = ? AND customer_id = ? LIMIT 1',
      [meterId, customerId]
    );
    if (!meters.length) return res.status(400).json({ error: { code: 'METER_CUSTOMER_MISMATCH', message: 'Meter does not belong to the supplied customer' } });

    const id = crypto.randomUUID();
    await getPool().execute(
      `INSERT INTO electricity_consumption
       (id, customer_id, meter_id, period_start, period_end, units_kwh)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, customerId, meterId, periodStart, periodEnd, unitsKwh]
    );
    res.status(201).json({ consumptionId: id });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
