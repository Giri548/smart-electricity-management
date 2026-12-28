const mysql = require('mysql2/promise');
const env = require('../config/env');

let pool;

function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: env.database.host,
      port: env.database.port,
      database: env.database.database,
      user: env.database.user,
      password: env.database.password,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      enableKeepAlive: true
    });
  }
  return pool;
}

async function testDatabaseConnection() {
  await getPool().query('SELECT 1 AS ok');
}

module.exports = { getPool, testDatabaseConnection };
