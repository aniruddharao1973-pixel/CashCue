require('dotenv').config();
const app = require('./app');
const { initDb } = require('./db/initDb');
const { initRealtimeListener } = require('./services/realtimeBus');

const PORT = parseInt(process.env.PORT || '5000', 10);

initDb()
  .then(() => {
    initRealtimeListener();
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`CashCue backend running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to start CashCue backend:', err);
    process.exit(1);
  });
