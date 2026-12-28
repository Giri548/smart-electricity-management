require('dotenv').config();

const app = require('./src/app');

const PORT = Number(process.env.PORT || 8080);

app.listen(PORT, () => {
  console.log(`PowerGrid server running at http://localhost:${PORT}`);
});
