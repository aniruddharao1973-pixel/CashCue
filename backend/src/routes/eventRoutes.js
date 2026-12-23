const express = require('express');
const jwt = require('jsonwebtoken');
const { query } = require('../config/db');
const { getJwtSecret } = require('../config/env');
const { authMiddleware } = require('../middleware/auth');
const { subscribeUserEvents } = require('../services/realtimeBus');

const router = express.Router();

function resolveToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.query && typeof req.query.token === 'string') {
    return req.query.token.trim();
  }
  return null;
}

router.get('/stream', (req, res) => {
  // Serverless environments (Vercel) do not support long-lived SSE streams;
  // clients automatically fall back to /api/events/version polling.
  if (process.env.VERCEL === '1') {
    return res.status(503).json({ error: 'SSE stream disabled in serverless mode; use /api/events/version polling' });
  }

  const token = resolveToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, getJwtSecret());
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') {
    res.flushHeaders();
  }

  res.write('retry: 3000\n');
  res.write('event: connected\ndata: {"ok":true}\n\n');

  let closed = false;
  let keepAlive = null;
  let unsubscribe = () => {};

  const cleanup = () => {
    if (closed) return;
    closed = true;
    if (keepAlive) clearInterval(keepAlive);
    unsubscribe();
  };

  unsubscribe = subscribeUserEvents(decoded.userId, (evt) => {
    if (closed) return;
    try {
      res.write(`event: cashcue\ndata: ${JSON.stringify(evt)}\n\n`);
    } catch {
      cleanup();
    }
  });

  keepAlive = setInterval(() => {
    if (closed) return;
    try {
      res.write(': ping\n\n');
    } catch {
      cleanup();
    }
  }, 20000);
  if (typeof keepAlive.unref === 'function') keepAlive.unref();

  req.on('close', cleanup);
  res.on('error', cleanup);

  return undefined;
});

router.get('/version', authMiddleware, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const [statsRes, latestRes] = await Promise.all([
      query(
        `SELECT COUNT(*)::int AS tx_count,
                COALESCE(MAX(id), 0)::int AS max_id,
                COALESCE(EXTRACT(EPOCH FROM MAX(updated_at)) * 1000, 0)::bigint AS max_updated_ms
         FROM transactions
         WHERE user_id = $1`,
        [userId]
      ),
      query(
        `SELECT t.id, t.type, t.amount, t.counterparty, t.bank_name, t.transaction_date,
                COALESCE(c.name, 'Others') AS category_name
         FROM transactions t
         LEFT JOIN categories c ON t.category_id = c.id
         WHERE t.user_id = $1
         ORDER BY t.id DESC
         LIMIT 1`,
        [userId]
      ),
    ]);

    const s = statsRes.rows[0] || { tx_count: 0, max_id: 0, max_updated_ms: 0 };
    const version = `${s.tx_count}:${s.max_id}:${s.max_updated_ms}`;
    const latestRow = latestRes.rows[0];

    return res.json({
      version,
      count: s.tx_count,
      latestTransaction: latestRow
        ? {
            id: latestRow.id,
            type: latestRow.type,
            amount: Number(latestRow.amount || 0),
            counterparty: latestRow.counterparty || '',
            bankName: latestRow.bank_name || '',
            categoryName: latestRow.category_name || 'Others',
            transactionDate: latestRow.transaction_date,
          }
        : null,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
