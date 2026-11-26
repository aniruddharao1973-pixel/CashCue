const { query } = require('../config/db');

function parseDeviceLabel(ua = '') {
  const s = String(ua || '');
  if (!s) return 'Unknown Device';
  if (/cashcue/i.test(s) || /okhttp/i.test(s)) return 'CashCue Android';
  if (/Edg\//i.test(s)) return /Windows/i.test(s) ? 'Edge on Windows' : 'Edge Browser';
  if (/Android/i.test(s) && /Chrome/i.test(s)) return 'Mobile Chrome on Android';
  if (/Android/i.test(s)) return 'Android Device';
  if (/iPhone|iPad|iOS/i.test(s) && /Safari/i.test(s)) return 'Safari on iOS';
  if (/Chrome/i.test(s) && /Windows/i.test(s)) return 'Chrome on Windows';
  if (/Chrome/i.test(s) && /Mac/i.test(s)) return 'Chrome on macOS';
  if (/Firefox/i.test(s) && /Windows/i.test(s)) return 'Firefox on Windows';
  if (/Firefox/i.test(s) && /Linux/i.test(s)) return 'Firefox on Linux';
  if (/Safari/i.test(s) && /Mac/i.test(s)) return 'Safari on macOS';
  if (/supertest|node/i.test(s)) return 'API Client';
  return 'Web Browser';
}

function extractClientMeta(req) {
  const rawIp = req?.ip || req?.headers?.['x-forwarded-for'] || req?.socket?.remoteAddress || '';
  const ipAddress = String(Array.isArray(rawIp) ? rawIp[0] : rawIp)
    .split(',')[0]
    .trim()
    .replace(/^::ffff:/, '')
    .slice(0, 64);
  const userAgent = String(req?.headers?.['user-agent'] || '').slice(0, 300);
  const deviceLabel = parseDeviceLabel(userAgent);
  return { ipAddress, userAgent, deviceLabel };
}

async function recordAuthEvent({ userId = null, email = '', eventType, req, reason = '' }) {
  try {
    const { ipAddress, userAgent, deviceLabel } = extractClientMeta(req);
    await query(
      `INSERT INTO auth_events (user_id, email, event_type, ip_address, user_agent, device_label, reason)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        userId || null,
        String(email || '').trim().toLowerCase().slice(0, 255),
        String(eventType || 'login_success').slice(0, 32),
        ipAddress,
        userAgent,
        deviceLabel,
        String(reason || '').slice(0, 255),
      ]
    );
  } catch (err) {
    console.error('[SecurityAudit] Failed to record auth event:', err.message);
  }
}

function serializeAuthEvent(row) {
  return {
    id: row.id,
    eventType: row.event_type,
    email: row.email || '',
    ipAddress: row.ip_address || '',
    deviceLabel: row.device_label || 'Web Browser',
    reason: row.reason || '',
    createdAt: row.created_at,
  };
}

async function getSecurityActivity(userId) {
  const [userRes, loginRes, failedRes, statsRes] = await Promise.all([
    query('SELECT auto_lock_seconds, email FROM users WHERE id = $1', [userId]),
    query(
      `SELECT id, event_type, email, ip_address, device_label, reason, created_at
       FROM auth_events
       WHERE user_id = $1 AND event_type IN ('login_success', 'password_reset', 'pin_updated')
       ORDER BY created_at DESC, id DESC
       LIMIT 25`,
      [userId]
    ),
    query(
      `SELECT id, event_type, email, ip_address, device_label, reason, created_at
       FROM auth_events
       WHERE (user_id = $1 OR ($2 <> '' AND LOWER(email) = LOWER($2)))
         AND event_type IN ('login_failed', 'pin_failed')
       ORDER BY created_at DESC, id DESC
       LIMIT 25`,
      [userId, userId ? '' : '']
    ).catch(async () => ({ rows: [] })),
    query(
      `SELECT
         COUNT(*) FILTER (WHERE event_type = 'login_success')::int AS total_logins,
         COUNT(*) FILTER (WHERE event_type IN ('login_failed', 'pin_failed'))::int AS failed_total,
         COUNT(*) FILTER (
           WHERE event_type IN ('login_failed', 'pin_failed')
             AND created_at >= NOW() - INTERVAL '24 hours'
         )::int AS failed_last_24h,
         MAX(created_at) FILTER (WHERE event_type = 'login_success') AS last_login_at
       FROM auth_events
       WHERE user_id = $1`,
      [userId]
    ),
  ]);

  const userRow = userRes.rows[0] || { auto_lock_seconds: 60, email: '' };
  let failedRows = failedRes.rows;

  // Include failed attempts targeting user's email even when user_id wasn't resolved
  if (userRow.email) {
    const failedByEmail = await query(
      `SELECT id, event_type, email, ip_address, device_label, reason, created_at
       FROM auth_events
       WHERE (user_id = $1 OR LOWER(email) = LOWER($2))
         AND event_type IN ('login_failed', 'pin_failed')
       ORDER BY created_at DESC, id DESC
       LIMIT 25`,
      [userId, userRow.email]
    );
    failedRows = failedByEmail.rows;
  }

  const s = statsRes.rows[0] || {};
  return {
    loginActivity: loginRes.rows.map(serializeAuthEvent),
    failedAttempts: failedRows.map(serializeAuthEvent),
    summary: {
      totalLogins: Number(s.total_logins || 0),
      failedTotal: Number(s.failed_total || 0),
      failedLast24h: Number(s.failed_last_24h || 0),
      lastLoginAt: s.last_login_at || null,
      autoLockSeconds: Number(userRow.auto_lock_seconds ?? 60),
    },
  };
}

module.exports = {
  extractClientMeta,
  recordAuthEvent,
  getSecurityActivity,
};
