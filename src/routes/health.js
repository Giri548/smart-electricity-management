const express = require('express');
const { testDatabaseConnection } = require('../database/pool');

const router = express.Router();

router.get('/', async (req, res) => {
  let database = 'not_configured';
  let databaseReady = false;

  if (process.env.DB_HOST && process.env.DB_NAME && process.env.DB_USER) {
    try {
      await testDatabaseConnection();
      database = 'connected';
      databaseReady = true;
    } catch (error) {
      database = 'unavailable';
    }
  }

  res.status(200).json({
    status: 'ok',
    service: 'powergrid-api',
    database,
    databaseReady,
    timestamp: new Date().toISOString()
  });
});

module.exports = router;
