const fs = require('fs');
const path = require('path');
const { pool } = require('../config/db');

async function initDb() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');
  await pool.query(sql);
}

if (require.main === module) {
  initDb()
    .then(() => {
      console.log('CashCue database schema initialized successfully.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Failed to initialize database schema:', err);
      process.exit(1);
    });
}

module.exports = { initDb };
