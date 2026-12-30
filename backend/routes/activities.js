const express = require('express');
const { getPool } = require('../database/pool');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { recordActivity } = require('../services/activityLog');

const router = express.Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const pool = getPool();
    let query = `SELECT a.id, a.user_id, u.name AS user_name, a.icon, a.color, a.text, a.created_at
                 FROM activity_logs a LEFT JOIN users u ON u.id = a.user_id`;
    const params = [];
    if (req.user.role === 'customer') {
      query += ' WHERE a.user_id = ?';
      params.push(req.user.sub);
    } else if (!['admin', 'officer'].includes(req.user.role)) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Insufficient role' } });
    }
    query += ' ORDER BY a.created_at DESC LIMIT 100';
    const [activities] = await pool.execute(query, params);
    res.json({ activities });
  } catch (error) {
    next(error);
  }
});

router.post('/', authorizeRoles('admin', 'officer'), async (req, res, next) => {
  try {
    const text = String(req.body.text || '').trim();
    if (!text) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Activity text is required' } });
    await recordActivity({ userId: req.user.sub, text, icon: req.body.icon, color: req.body.color });
    res.status(201).json({ recorded: true });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
