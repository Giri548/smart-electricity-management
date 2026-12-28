const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const { rateLimit } = require('express-rate-limit');

const env = require('./config/env');
const healthRouter = require('./routes/health');
const authRouter = require('./routes/auth');
const usersRouter = require('./routes/users');
const customersRouter = require('./routes/customers');
const metersRouter = require('./routes/meters');
const readingsRouter = require('./routes/readings');
const consumptionRouter = require('./routes/consumption');
const billsRouter = require('./routes/bills');
const paymentsRouter = require('./routes/payments');
const outagesRouter = require('./routes/outages');
const assignmentsRouter = require('./routes/assignments');
const gridRouter = require('./routes/grid');
const activitiesRouter = require('./routes/activities');
const dashboardRouter = require('./routes/dashboard');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({
  origin(origin, callback) {
    if (!origin || env.corsOrigins.includes(origin)) return callback(null, true);
    return callback(Object.assign(new Error('Origin is not allowed by CORS'), { status: 403, code: 'CORS_ORIGIN_DENIED' }));
  },
  credentials: true
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));

if (env.nodeEnv !== 'test') app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));

app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false
}));

app.use('/api/v1/health', healthRouter);
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/users', usersRouter);
app.use('/api/v1/customers', customersRouter);
app.use('/api/v1/meters', metersRouter);
app.use('/api/v1/readings', readingsRouter);
app.use('/api/v1/consumption', consumptionRouter);
app.use('/api/v1/bills', billsRouter);
app.use('/api/v1/payments', paymentsRouter);
app.use('/api/v1/outages', outagesRouter);
app.use('/api/v1/assignments', assignmentsRouter);
app.use('/api/v1/grid', gridRouter);
app.use('/api/v1/activities', activitiesRouter);
app.use('/api/v1/dashboard', dashboardRouter);

app.use('/api', notFound);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
