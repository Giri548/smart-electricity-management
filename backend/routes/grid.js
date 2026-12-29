const express = require('express');

const { getPool } = require('../database/pool');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { finiteNumber } = require('../validators');

const router = express.Router();
router.use(authenticate);
router.use(authorizeRoles('admin', 'officer'));

router.get('/zones', async (req, res, next) => {
  try {
    const [rows] = await getPool().execute(
      `SELECT id, zone_code, name, load_mw, capacity_mw, voltage_kv,
              frequency_hz, status, customer_count, updated_at
       FROM grid_zones ORDER BY zone_code`
    );
    res.json({ zones: rows, telemetryType: 'simulated' });
  } catch (error) {
    next(error);
  }
});

router.get('/zones/:zoneId/telemetry', async (req, res, next) => {
  try {
    const [rows] = await getPool().execute(
      `SELECT load_mw, voltage_kv, frequency_hz, observed_at
       FROM grid_telemetry
       WHERE zone_id = ?
       ORDER BY observed_at DESC
       LIMIT 500`,
      [req.params.zoneId]
    );
    res.json({ telemetry: rows, telemetryType: 'simulated' });
  } catch (error) {
    next(error);
  }
});

router.post('/telemetry', async (req, res, next) => {
  try {
    const { zoneId, loadMw, voltageKv, frequencyHz } = req.body;
    const invalidNumber = finiteNumber(loadMw, 'loadMw') ||
      finiteNumber(voltageKv, 'voltageKv', { allowZero: false }) ||
      finiteNumber(frequencyHz, 'frequencyHz', { allowZero: false });
    if (!zoneId || invalidNumber) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: invalidNumber || 'Zone and valid telemetry values are required' } });
    }
    const pool = getPool();
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [zones] = await connection.execute(
        'SELECT id, capacity_mw FROM grid_zones WHERE id = ? LIMIT 1',
        [zoneId]
      );
      if (!zones.length) {
        await connection.rollback();
        return res.status(404).json({ error: { code: 'ZONE_NOT_FOUND', message: 'Grid zone not found' } });
      }
      await connection.execute(
        `INSERT INTO grid_telemetry (id, zone_id, load_mw, voltage_kv, frequency_hz)
         VALUES (UUID(), ?, ?, ?, ?)`,
        [zoneId, loadMw, voltageKv, frequencyHz]
      );
      await connection.execute(
        `UPDATE grid_zones
         SET load_mw = ?, voltage_kv = ?, frequency_hz = ?,
             status = CASE
               WHEN ? >= capacity_mw THEN 'Critical'
               WHEN ? >= capacity_mw * 0.85 THEN 'Warning'
               ELSE 'Normal'
             END
         WHERE id = ?`,
        [loadMw, voltageKv, frequencyHz, loadMw, loadMw, zoneId]
      );
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
    res.status(201).json({ zoneId, telemetryType: 'simulated' });
  } catch (error) {
    next(error);
  }
});

router.get('/analytics', async (req, res, next) => {
  try {
    const pool = getPool();
    const [[customerStats]] = await pool.execute(
      `SELECT COUNT(*) AS totalCustomers,
              SUM(status = 'Active') AS activeCustomers,
              COALESCE(SUM(monthly_units), 0) AS monthlyUnits
       FROM customers`
    );
    const [[billingStats]] = await pool.execute(
      `SELECT COALESCE(SUM(amount), 0) AS totalBilled,
              SUM(status = 'Paid') AS paidBills,
              SUM(status = 'Overdue') AS overdueBills
       FROM bills`
    );
    const [[outageStats]] = await pool.execute(
      `SELECT SUM(status = 'Reported') AS reportedOutages,
              SUM(status = 'In Progress') AS inProgressOutages,
              SUM(status = 'Resolved') AS resolvedOutages
       FROM outages`
    );
    res.json({ customerStats, billingStats, outageStats });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
