const { Pool, types } = require('pg');
const { getDbPoolConfig } = require('./env');

// Parse PostgreSQL NUMERIC/DECIMAL (OID 1700) as JavaScript float instead of string
types.setTypeParser(1700, (val) => (val === null ? null : parseFloat(val)));

const pool = new Pool(getDbPoolConfig());

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err);
});

async function query(text, params) {
  return pool.query(text, params);
}

module.exports = {
  pool,
  query,
};
