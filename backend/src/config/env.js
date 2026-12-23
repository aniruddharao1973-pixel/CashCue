const crypto = require('crypto');
require('dotenv').config();

const INSECURE_SECRETS = new Set([
  'change_me_in_production',
  'cashcue_dev_fallback_secret',
]);

let ephemeralJwtSecret = null;

function getJwtSecret() {
  const configured = (process.env.JWT_SECRET || '').trim();
  const isProd = process.env.NODE_ENV === 'production';

  if (configured && !INSECURE_SECRETS.has(configured)) {
    return configured;
  }

  if (isProd) {
    throw new Error(
      'FATAL: JWT_SECRET must be set to a strong, non-default secret in production.'
    );
  }

  if (configured && INSECURE_SECRETS.has(configured) && !process.env.ALLOW_WEAK_JWT) {
    // Allow explicit test/dev .env only if not prod, or generate strong ephemeral if unset
    return configured;
  }

  if (!ephemeralJwtSecret) {
    ephemeralJwtSecret = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralJwtSecret;
}

function getDbPoolConfig() {
  const isVercel = process.env.VERCEL === '1';
  const baseReliability = {
    max: isVercel ? 5 : 10,
    keepAlive: true,
    keepAliveInitialDelayMillis: 15000,
    idleTimeoutMillis: isVercel ? 10000 : 30000,
    connectionTimeoutMillis: 10000,
  };

  if (process.env.DATABASE_URL && process.env.DATABASE_URL.trim()) {
    const connectionString = process.env.DATABASE_URL.trim();
    const needsSsl =
      /sslmode=require/i.test(connectionString) ||
      (isVercel && !/localhost|127\.0\.0\.1/i.test(connectionString));
    return {
      ...baseReliability,
      connectionString,
      ...(needsSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    };
  }

  const host = (process.env.PGHOST || 'localhost').trim();
  const port = parseInt(process.env.PGPORT || '5432', 10);
  const user = (process.env.PGUSER || '').trim();
  const password = process.env.PGPASSWORD;
  const database = (process.env.PGDATABASE || '').trim();

  if (!user || !password || !database) {
    throw new Error(
      'FATAL: Database credentials (DATABASE_URL or PGUSER/PGPASSWORD/PGDATABASE) must be configured in environment variables.'
    );
  }

  return { ...baseReliability, host, port, user, password, database };
}

function getBcryptRounds() {
  return process.env.NODE_ENV === 'test' ? 10 : 12;
}

function getCorsOrigin() {
  if (process.env.CORS_ORIGIN && process.env.CORS_ORIGIN.trim()) {
    return process.env.CORS_ORIGIN.split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return process.env.NODE_ENV === 'production' ? false : true;
}

module.exports = {
  getJwtSecret,
  getDbPoolConfig,
  getBcryptRounds,
  getCorsOrigin,
};
