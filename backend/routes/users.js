const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { getPool } = require('../database/pool');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { validEmail } = require('../validators');

const router = express.Router();
router.use(authenticate);

router.get('/', authorizeRoles('admin'), async (req, res, next) => {
  try {
    const [users] = await getPool().execute(
      `SELECT id, email, role, name, is_active, created_at
       FROM users ORDER BY created_at DESC`
    );
    res.json({ users });
  } catch (error) {
    next(error);
  }
});

router.post('/', authorizeRoles('admin'), async (req, res, next) => {
  const { name, email, password, role, department } = req.body;
  if (!name || !validEmail(email) || typeof password !== 'string' || password.length < 12 ||
      !['admin', 'officer'].includes(role)) {
    return res.status(400).json({
      error: { code: 'VALIDATION_ERROR', message: 'Valid name/email, a 12-character password, and staff role are required' }
    });
  }

  const pool = getPool();
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const userId = crypto.randomUUID();
    await connection.execute(
      'INSERT INTO users (id, email, password_hash, role, name) VALUES (?, ?, ?, ?, ?)',
      [userId, email.trim().toLowerCase(), await bcrypt.hash(password, 12), role, name.trim()]
    );
    await connection.execute(
      'INSERT INTO employees (id, user_id, public_code, department) VALUES (?, ?, ?, ?)',
      [crypto.randomUUID(), userId, `${role.toUpperCase()}-${userId.slice(0, 8)}`, String(department || 'Operations').slice(0, 80)]
    );
    await connection.commit();
    res.status(201).json({ user: { id: userId, email: email.trim().toLowerCase(), name: name.trim(), role } });
  } catch (error) {
    await connection.rollback();
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: { code: 'EMAIL_EXISTS', message: 'An account with this email already exists' } });
    }
    next(error);
  } finally {
    connection.release();
  }
});

router.patch('/:id/active', authorizeRoles('admin'), async (req, res, next) => {
  try {
    if (typeof req.body.active !== 'boolean') {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'active must be a boolean' } });
    }
    if (req.params.id === req.user.sub && !req.body.active) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'You cannot deactivate your own account' } });
    }
    const [result] = await getPool().execute(
      'UPDATE users SET is_active = ? WHERE id = ?',
      [req.body.active, req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'User not found' } });
    res.json({ userId: req.params.id, active: req.body.active });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
