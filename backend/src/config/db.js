const { Pool, types } = require('pg');
require('dotenv').config();

// Parse PostgreSQL NUMERIC/DECIMAL (OID 1700) as JavaScript float instead of string
types.setTypeParser(1700, (val) => (val === null ? null : parseFloat(val)));

const poolConfig = process.env.DATABASE_URL
  ? { connectionString: process.env.DATABASE_URL }
  : {
      host: process.env.PGHOST || 'localhost',
      port: parseInt(process.env.PGPORT || '5432', 10),
      user: process.env.PGUSER || 'postgres',
      password: process.env.PGPASSWORD || 'Postgre',
      database: process.env.PGDATABASE || 'payment_tracker',
    };

const pool = new Pool(poolConfig);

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
