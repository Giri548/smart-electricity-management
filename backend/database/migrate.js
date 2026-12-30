const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

let env;

async function migrate() {
  env = require('../config/env');
  if (!env.database.user || !env.database.password) {
    throw new Error('DB_USER and DB_PASSWORD are required');
  }

  if (!/^[A-Za-z0-9_$]+$/.test(env.database.database)) {
    throw new Error('DB_NAME may contain only letters, numbers, underscores, and dollar signs');
  }

  const connection = await mysql.createConnection({
    host: env.database.host,
    port: env.database.port,
    user: env.database.user,
    password: env.database.password,
    multipleStatements: false
  });

  try {
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${env.database.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await connection.query(`USE \`${env.database.database}\``);
    await connection.query(
      `CREATE TABLE IF NOT EXISTS migrations (
        id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
        name VARCHAR(255) NOT NULL UNIQUE,
        executed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB`
    );

    const migrationDir = path.join(__dirname, '..', 'migrations');
    const files = fs.readdirSync(migrationDir)
      .filter(file => file.endsWith('.sql'))
      .sort();

    for (const file of files) {
      const [existing] = await connection.query('SELECT id FROM migrations WHERE name = ?', [file]);
      if (existing.length) continue;

      const sql = fs.readFileSync(path.join(migrationDir, file), 'utf8');
      const statements = sql
        .split(/;\s*(?:\r?\n|$)/)
        .map(statement => statement.trim())
        .filter(Boolean);

      for (const statement of statements) await connection.query(statement);
      await connection.query('INSERT INTO migrations (name) VALUES (?)', [file]);
      console.log(`Applied migration ${file}`);
    }
  } finally {
    await connection.end();
  }
}

if (require.main === module) {
  migrate().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = migrate;
