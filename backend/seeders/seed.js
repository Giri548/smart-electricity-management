const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const env = require('../config/env');
const { getPool } = require('../database/pool');

const id = () => crypto.randomUUID();

async function seed() {
  const pool = getPool();

  if (!env.database.user || !env.database.password) {
    throw new Error('DB_USER and DB_PASSWORD are required');
  }

  if (!process.env.SEED_DEMO_PASSWORD || process.env.SEED_DEMO_PASSWORD.length < 12) {
    throw new Error('Set SEED_DEMO_PASSWORD to a value of at least 12 characters before seeding');
  }

  const passwordHash = await bcrypt.hash(process.env.SEED_DEMO_PASSWORD, 12);
  const customerId = id();
  const customerUserId = id();
  const adminUserId = id();
  const officerUserId = id();

  await pool.execute(
    `INSERT INTO users (id, email, password_hash, role, name)
     VALUES (?, 'customer@powergrid.com', ?, 'customer', 'Aarav Sharma')
     ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), name = VALUES(name), is_active = TRUE`,
    [customerUserId, passwordHash]
  );
  await pool.execute(
    `INSERT INTO users (id, email, password_hash, role, name)
     VALUES (?, 'admin@powergrid.com', ?, 'admin', 'Priya Nair')
     ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), name = VALUES(name), is_active = TRUE`,
    [adminUserId, passwordHash]
  );
  await pool.execute(
    `INSERT INTO users (id, email, password_hash, role, name)
     VALUES (?, 'officer@powergrid.com', ?, 'officer', 'Vikram Patel')
     ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), name = VALUES(name), is_active = TRUE`,
    [officerUserId, passwordHash]
  );

  const [customerUser] = await pool.query('SELECT id FROM users WHERE email = ?', ['customer@powergrid.com']);
  const [adminUser] = await pool.query('SELECT id FROM users WHERE email = ?', ['admin@powergrid.com']);
  const [officerUser] = await pool.query('SELECT id FROM users WHERE email = ?', ['officer@powergrid.com']);

  await pool.execute(
    `INSERT INTO customers (id, user_id, public_code, name, email, phone, address, area, customer_type, status, monthly_units, joined_at)
     VALUES (?, ?, 'CUST-1001', 'Aarav Sharma', 'customer@powergrid.com', '+91 98765 43210',
             '42 Green Park Ave, North Zone', 'North Zone', 'Residential', 'Active', 428, '2023-03-14')
     ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), name = VALUES(name), status = VALUES(status), monthly_units = VALUES(monthly_units)`,
    [customerId, customerUser[0].id]
  );

  await pool.execute(
    `INSERT INTO employees (id, user_id, public_code, department)
     VALUES (?, ?, 'ADM-01', 'Operations')
     ON DUPLICATE KEY UPDATE department = VALUES(department)`,
    [id(), adminUser[0].id]
  );
  await pool.execute(
    `INSERT INTO employees (id, user_id, public_code, department)
     VALUES (?, ?, 'OFF-14', 'Field Operations')
     ON DUPLICATE KEY UPDATE department = VALUES(department)`,
    [id(), officerUser[0].id]
  );

  const [customer] = await pool.query('SELECT id FROM customers WHERE public_code = ?', ['CUST-1001']);
  await pool.execute(
    `INSERT INTO meters (id, customer_id, meter_number, status, installed_at)
     VALUES (?, ?, 'MTR-448901', 'Active', '2023-03-14')
     ON DUPLICATE KEY UPDATE status = VALUES(status)`,
    [id(), customer[0].id]
  );

  const zones = [
    ['Z-1', 'North Zone', 42.6, 60, 229.4, 50.01, 'Normal', 1280],
    ['Z-2', 'Central Hub', 68.2, 85, 230.1, 49.99, 'Normal', 1940],
    ['Z-3', 'East Sector', 51.8, 58, 218.6, 49.88, 'Warning', 960],
    ['Z-4', 'West Industrial', 94.5, 110, 231.0, 50.0, 'Normal', 410],
    ['Z-5', 'South District', 36.4, 42, 212.3, 49.82, 'Critical', 830]
  ];

  for (const zone of zones) {
    await pool.execute(
      `INSERT INTO grid_zones (id, zone_code, name, load_mw, capacity_mw, voltage_kv, frequency_hz, status, customer_count)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE load_mw = VALUES(load_mw), voltage_kv = VALUES(voltage_kv),
                               frequency_hz = VALUES(frequency_hz), status = VALUES(status),
                               customer_count = VALUES(customer_count)`,
      [id(), ...zone]
    );
  }

  console.log('PowerGrid demo seed completed');
  await pool.end();
}

seed().catch(error => {
  console.error(error.message);
  const { closePool } = require('../database/pool');
  closePool().catch(closeError => console.error(closeError.message)).finally(() => {
    process.exitCode = 1;
  });
});
