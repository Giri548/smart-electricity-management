const { getPool } = require('../database/pool');

async function getSummary(req, res, next) {
  try {
    const pool = getPool();
    if (req.user.role === 'customer') {
      const [[summary]] = await pool.execute(
        `SELECT COUNT(DISTINCT b.id) AS billCount,
                COALESCE(SUM(CASE WHEN b.status <> 'Paid' THEN b.amount ELSE 0 END), 0) AS outstandingAmount,
                COALESCE(c.monthly_units, 0) AS monthlyUnits,
                (SELECT COUNT(*) FROM outages o WHERE o.reported_by = ? AND o.status <> 'Resolved') AS activeOutages
         FROM customers c
         LEFT JOIN bills b ON b.customer_id = c.id
         WHERE c.user_id = ?
         GROUP BY c.id`,
        [req.user.sub, req.user.sub]
      );
      return res.json({ summary: summary || { billCount: 0, outstandingAmount: 0, monthlyUnits: 0, activeOutages: 0 } });
    }

    if (!['admin', 'officer'].includes(req.user.role)) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Insufficient role' } });
    }

    const [[customerStats]] = await pool.execute(
      `SELECT COUNT(*) AS customers,
              COALESCE(SUM(status = 'Active'), 0) AS activeCustomers,
              COALESCE(SUM(monthly_units), 0) AS monthlyUnits
       FROM customers`
    );
    const [[billStats]] = await pool.execute(
      `SELECT COUNT(*) AS bills,
              COALESCE(SUM(amount), 0) AS billedAmount,
              COALESCE(SUM(status = 'Paid'), 0) AS paidBills
       FROM bills`
    );
    const [[outageStats]] = await pool.execute(
      `SELECT COALESCE(SUM(status <> 'Resolved'), 0) AS activeOutages FROM outages`
    );
    return res.json({ summary: { ...customerStats, ...billStats, ...outageStats } });
  } catch (error) {
    return next(error);
  }
}

module.exports = { getSummary };
