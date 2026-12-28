const express = require('express');
const { authenticate } = require('../middleware/auth');
const { getSummary } = require('../controllers/dashboard');

const router = express.Router();
router.get('/summary', authenticate, getSummary);

module.exports = router;
