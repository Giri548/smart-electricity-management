const express = require('express');

const { getPool } = require('../database/pool');
const { authenticate, authorizeRoles } = require('../middleware/auth');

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

router.post('/telemetry', async (req, res, next) => {
  try {
    const { zoneId, loadMw, voltageKv, frequencyHz } = req.body;
    if (!zoneId || loadMw === undefined || voltageKv === undefined || frequencyHz === undefined) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Zone and telemetry values are required' } });
    }
    const pool = getPool();
    await pool.execute(
      `INSERT INTO grid_telemetry (id, zone_id, load_mw, voltage_kv, frequency_hz)
       VALUES (UUID(), ?, ?, ?, ?)`,
      [zoneId, loadMw, voltageKv, frequencyHz]
    );
    await pool.execute(
      `UPDATE grid_zones SET load_mw = ?, voltage_kv = ?, frequency_hz = ? WHERE id = ?`,
      [loadMw, voltageKv, frequencyHz, zoneId]
    );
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
