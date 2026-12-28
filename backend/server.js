const env = require('./config/env');
const app = require('./app');
const { closePool } = require('./database/pool');

const server = app.listen(env.port, () => {
  console.log(`PowerGrid API running at http://localhost:${env.port}`);
});

function shutdown() {
  server.close(() => {
    closePool().finally(() => process.exit(0));
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
