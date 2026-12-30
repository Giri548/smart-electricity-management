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
    const limitRaw = req.query.limit === undefined ? '50' : req.query.limit;
    const offsetRaw = req.query.offset === undefined ? '0' : req.query.offset;
    const limit = Number(limitRaw);
    const offset = Number(offsetRaw);
    if (!/^\d+$/.test(String(limitRaw)) || !Number.isInteger(limit) || limit < 1 || limit > 100 ||
        !/^\d+$/.test(String(offsetRaw)) || !Number.isInteger(offset) || offset < 0) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'limit must be 1-100 and offset must be a non-negative integer' }
      });
    }
    let query = `SELECT r.id, r.meter_id, m.meter_number, c.public_code AS customer_code,
                        r.reading_kwh, r.reading_date, r.recorded_by, r.created_at
                 FROM meter_readings r
                 JOIN meters m ON m.id = r.meter_id
                 JOIN customers c ON c.id = m.customer_id`;
    const params = [];
    if (req.user.role === 'customer') {
      query += ' WHERE c.user_id = ?';
      params.push(req.user.sub);
    } else if (!['admin', 'officer'].includes(req.user.role)) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Insufficient role' } });
    }
    query += ' ORDER BY r.reading_date DESC LIMIT ? OFFSET ?';
    const [readings] = await pool.execute(query, [...params, limit, offset]);
    res.json({ readings, pagination: { limit, offset, returned: readings.length } });
  } catch (error) {
    next(error);
  }
});

router.post('/', authorizeRoles('admin', 'officer'), async (req, res, next) => {
  const { meterId, readingKwh, readingDate } = req.body;
  const numberError = finiteNumber(readingKwh, 'readingKwh');
  if (!meterId || numberError || !validDate(readingDate)) {
    return res.status(400).json({
      error: { code: 'VALIDATION_ERROR', message: numberError || 'meterId and a valid YYYY-MM-DD readingDate are required' }
    });
  }
  if (readingDate > new Date().toISOString().slice(0, 10)) {
    return res.status(400).json({
      error: { code: 'VALIDATION_ERROR', message: 'Reading date cannot be in the future' }
    });
  }

  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    const [meters] = await connection.execute('SELECT id FROM meters WHERE id = ? AND status = ? FOR UPDATE', [meterId, 'Active']);
    if (!meters.length) {
      await connection.rollback();
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Active meter not found' } });
    }
    const [previous] = await connection.execute(
      'SELECT reading_kwh, reading_date FROM meter_readings WHERE meter_id = ? ORDER BY reading_date DESC LIMIT 1 FOR UPDATE',
      [meterId]
    );
    if (previous.length && String(readingDate) < previous[0].reading_date.toISOString().slice(0, 10)) {
      await connection.rollback();
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Reading date cannot be earlier than the latest reading' } });
    }
    if (previous.length && Number(readingKwh) < Number(previous[0].reading_kwh)) {
      await connection.rollback();
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Reading cannot be lower than the previous reading' } });
    }
    const id = crypto.randomUUID();
    await connection.execute(
      'INSERT INTO meter_readings (id, meter_id, reading_kwh, reading_date, recorded_by) VALUES (?, ?, ?, ?, ?)',
      [id, meterId, readingKwh, readingDate, req.user.sub]
    );
    await connection.commit();
    res.status(201).json({ reading: { id, meterId, readingKwh: Number(readingKwh), readingDate } });
  } catch (error) {
    await connection.rollback();
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: { code: 'READING_EXISTS', message: 'A reading already exists for this meter and date' } });
    }
    next(error);
  } finally {
    connection.release();
  }
});

module.exports = router;
