const jwt = require('jsonwebtoken');
const { query } = require('../config/db');
const { getJwtSecret } = require('../config/env');

async function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    const { rows } = await query(
      'SELECT id, email, token_version FROM users WHERE id = $1 LIMIT 1',
      [decoded.userId]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }
    const dbVersion = Number(rows[0].token_version || 1);
    const tokenVersion = Number(decoded.tv || 1);
    if (tokenVersion !== dbVersion) {
      return res.status(401).json({ error: 'Session revoked. Please sign in again.' });
    }
    req.user = {
      id: rows[0].id,
      email: rows[0].email,
    };
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

module.exports = { authMiddleware };
