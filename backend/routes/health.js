const express = require('express');
const { testDatabaseConnection } = require('../database/pool');

const router = express.Router();

router.get('/', async (req, res) => {
  let database = 'not_configured';
  let databaseReady = false;

  if (require('../config/env').databaseConfigured) {
    try {
      await testDatabaseConnection();
      database = 'connected';
      databaseReady = true;
    } catch {
      database = 'unavailable';
    }
  }

  res.status(200).json({
    status: database === 'unavailable' ? 'degraded' : 'ok',
    service: 'powergrid-api',
    database,
    databaseReady,
    timestamp: new Date().toISOString()
  });
});

module.exports = router;
