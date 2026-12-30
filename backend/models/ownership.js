async function customerForUser(pool, userId) {
  const [rows] = await pool.execute('SELECT id FROM customers WHERE user_id = ? LIMIT 1', [userId]);
  return rows[0] || null;
}

async function userOwnsCustomer(pool, userId, customerId) {
  const [rows] = await pool.execute(
    'SELECT id FROM customers WHERE id = ? AND user_id = ? LIMIT 1',
    [customerId, userId]
  );
  return rows.length > 0;
}

module.exports = { customerForUser, userOwnsCustomer };
