const crypto = require('crypto');
const { getPool } = require('../database/pool');

async function recordActivity({ userId = null, text, icon = 'bi-activity', color = 'primary' }) {
  if (!text || typeof text !== 'string') throw new TypeError('Activity text is required');
  await getPool().execute(
    'INSERT INTO activity_logs (id, user_id, text, icon, color) VALUES (?, ?, ?, ?, ?)',
    [crypto.randomUUID(), userId, text.slice(0, 255), icon, color]
  );
}

module.exports = { recordActivity };
