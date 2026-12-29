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
    const icon = typeof req.body.icon === 'string' ? req.body.icon.trim() : '';
    const color = typeof req.body.color === 'string' ? req.body.color.trim() : '';
    if (!text || text.length > 255) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Activity text must be a non-empty string of at most 255 characters' } });
    }
    if (icon.length > 80 || color.length > 32) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Activity icon or color is too long' } });
    }
    await recordActivity({ userId: req.user.sub, text, icon: icon || undefined, color: color || undefined });
    res.status(201).json({ recorded: true });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
