const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const { rateLimit } = require('express-rate-limit');

const env = require('./config/env');
const healthRouter = require('./routes/health');
const authRouter = require('./routes/auth');
const customersRouter = require('./routes/customers');
const billsRouter = require('./routes/bills');
const outagesRouter = require('./routes/outages');
const gridRouter = require('./routes/grid');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: env.corsOrigin, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));

if (env.nodeEnv !== 'test') {
  app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));
}

app.use('/api/v1/health', healthRouter);
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/customers', customersRouter);
app.use('/api/v1/bills', billsRouter);
app.use('/api/v1/outages', outagesRouter);
app.use('/api/v1/grid', gridRouter);

app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false
}));

app.use(express.static(env.frontendRoot));

app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) return notFound(req, res);
  if (req.accepts('html')) {
    return res.sendFile(path.join(env.frontendRoot, 'index.html'));
  }
  return next();
});

app.use(errorHandler);

module.exports = app;
