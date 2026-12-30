const { getPool, closePool } = require('./pool');
const env = require('../config/env');

async function inspectDatabase() {
  if (!env.databaseConfigured) {
    throw new Error('DB_HOST, DB_NAME, DB_USER, and DB_PASSWORD are required');
  }

  try {
    const [tables] = await getPool().execute(
      `SELECT table_name, engine, table_rows
       FROM information_schema.tables
       WHERE table_schema = ?
       ORDER BY table_name`,
      [env.database.database]
    );
    const [columns] = await getPool().execute(
      `SELECT table_name, column_name, column_type, is_nullable, column_key
       FROM information_schema.columns
       WHERE table_schema = ?
       ORDER BY table_name, ordinal_position`,
      [env.database.database]
    );

    const columnsByTable = new Map();
    for (const column of columns) {
      if (!columnsByTable.has(column.TABLE_NAME)) columnsByTable.set(column.TABLE_NAME, []);
      columnsByTable.get(column.TABLE_NAME).push({
        name: column.COLUMN_NAME,
        type: column.COLUMN_TYPE,
        nullable: column.IS_NULLABLE === 'YES',
        key: column.COLUMN_KEY || null
      });
    }

    console.log(JSON.stringify({
      database: env.database.database,
      tables: tables.map(table => ({
        name: table.TABLE_NAME,
        engine: table.ENGINE,
        estimatedRows: table.TABLE_ROWS,
        columns: columnsByTable.get(table.TABLE_NAME) || []
      }))
    }, null, 2));
  } finally {
    await closePool();
  }
}

if (require.main === module) {
  inspectDatabase().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = inspectDatabase;
