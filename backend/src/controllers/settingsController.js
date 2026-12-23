const bcrypt = require('bcryptjs');
const { pool, query } = require('../config/db');
const { getBcryptRounds } = require('../config/env');
const { pinFailureTracker } = require('../middleware/rateLimiter');
const { getSecurityActivity, recordAuthEvent } = require('../services/securityAudit');
const { serializeUser } = require('./authController');

const ALLOWED_AUTO_LOCK_SECONDS = new Set([0, 30, 60, 120, 300, 600]);
const SAFE_DATA_IMAGE_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,/i;

async function getSettings(req, res, next) {
  try {
    const { rows } = await query('SELECT * FROM users WHERE id = $1', [req.user.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    return res.json({ settings: serializeUser(rows[0]) });
  } catch (err) {
    return next(err);
  }
}

async function updateProfile(req, res, next) {
  try {
    const fullName = String(req.body.fullName || '').trim();
    const phone = String(req.body.phone || '').trim();

    if (!fullName) {
      return res.status(400).json({ error: 'Full name is required' });
    }

    const hasPhoto = req.body.profilePhoto !== undefined;
    let nextPhoto = null;
    if (hasPhoto) {
      const rawPhoto = String(req.body.profilePhoto || '').trim();
      if (rawPhoto !== '') {
        if (!SAFE_DATA_IMAGE_REGEX.test(rawPhoto)) {
          return res
            .status(400)
            .json({ error: 'Profile photo must be a base64 JPEG, PNG, or WEBP image' });
        }
        if (rawPhoto.length > 500000) {
          return res.status(400).json({ error: 'Profile photo exceeds 500KB limit' });
        }
      }
      nextPhoto = rawPhoto;
    }

    const { rows } = hasPhoto
      ? await query(
          `UPDATE users
           SET full_name = $1, phone = $2, profile_photo = $3, updated_at = NOW()
           WHERE id = $4
           RETURNING *`,
          [fullName, phone, nextPhoto, req.user.id]
        )
      : await query(
          `UPDATE users
           SET full_name = $1, phone = $2, updated_at = NOW()
           WHERE id = $3
           RETURNING *`,
          [fullName, phone, req.user.id]
        );
    return res.json({ settings: serializeUser(rows[0]) });
  } catch (err) {
    return next(err);
  }
}

async function updatePreferences(req, res, next) {
  try {
    const { rows: existingRows } = await query('SELECT * FROM users WHERE id = $1', [req.user.id]);
    if (existingRows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    const existing = existingRows[0];

    const currency =
      req.body.currency !== undefined
        ? String(req.body.currency).trim().toUpperCase().slice(0, 10) || 'INR'
        : existing.currency;
    const theme =
      req.body.theme === 'dark' || req.body.theme === 'light'
        ? req.body.theme
        : existing.theme;
    const biometricEnabled =
      req.body.biometricEnabled !== undefined
        ? Boolean(req.body.biometricEnabled)
        : existing.biometric_enabled;
    const notificationAccessEnabled =
      req.body.notificationAccessEnabled !== undefined
        ? Boolean(req.body.notificationAccessEnabled)
        : existing.notification_access_enabled;

    let autoLockSeconds = Number(existing.auto_lock_seconds ?? 60);
    if (req.body.autoLockSeconds !== undefined) {
      const candidate = Number(req.body.autoLockSeconds);
      if (!ALLOWED_AUTO_LOCK_SECONDS.has(candidate)) {
        return res.status(400).json({
          error: 'autoLockSeconds must be one of 0, 30, 60, 120, 300, or 600',
        });
      }
      autoLockSeconds = candidate;
    }

    const { rows } = await query(
      `UPDATE users
       SET currency = $1,
           theme = $2,
           biometric_enabled = $3,
           notification_access_enabled = $4,
           auto_lock_seconds = $5,
           updated_at = NOW()
       WHERE id = $6
       RETURNING *`,
      [currency, theme, biometricEnabled, notificationAccessEnabled, autoLockSeconds, req.user.id]
    );

    return res.json({ settings: serializeUser(rows[0]) });
  } catch (err) {
    return next(err);
  }
}

async function updatePin(req, res, next) {
  try {
    const enabled = Boolean(req.body.enabled);
    const pin = String(req.body.pin || '').trim();

    if (enabled) {
      if (!/^\d{4}$/.test(pin)) {
        return res.status(400).json({ error: 'PIN must be exactly 4 digits' });
      }
      const pinHash = await bcrypt.hash(pin, getBcryptRounds());
      const { rows } = await query(
        `UPDATE users
         SET pin_enabled = TRUE, pin_hash = $1, updated_at = NOW()
         WHERE id = $2
         RETURNING *`,
        [pinHash, req.user.id]
      );
      pinFailureTracker.clear(req.user.id);
      await recordAuthEvent({
        userId: req.user.id,
        email: req.user.email,
        eventType: 'pin_updated',
        req,
        reason: '4-Digit PIN configured',
      });
      return res.json({ settings: serializeUser(rows[0]) });
    }

    const { rows } = await query(
      `UPDATE users
       SET pin_enabled = FALSE, pin_hash = NULL, updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [req.user.id]
    );
    pinFailureTracker.clear(req.user.id);
    await recordAuthEvent({
      userId: req.user.id,
      email: req.user.email,
      eventType: 'pin_updated',
      req,
      reason: '4-Digit PIN disabled',
    });
    return res.json({ settings: serializeUser(rows[0]) });
  } catch (err) {
    return next(err);
  }
}

async function verifyPin(req, res, next) {
  try {
    const gate = pinFailureTracker.check(req.user.id);
    if (gate.blocked) {
      res.setHeader('Retry-After', String(gate.retryAfterSeconds));
      return res.status(429).json({
        error: `Too many incorrect PIN attempts. Try again in ${Math.ceil(
          gate.retryAfterSeconds / 60
        )} minute(s).`,
        retryAfterSeconds: gate.retryAfterSeconds,
      });
    }

    // Serverless-safe DB check: enforce 5 failed PIN attempts per 15 min across cold starts
    const { rows: dbFailRows } = await query(
      `SELECT COUNT(*)::int AS fail_count,
              EXTRACT(EPOCH FROM (MIN(created_at) + INTERVAL '15 minutes' - NOW()))::int AS retry_sec
       FROM auth_events
       WHERE user_id = $1
         AND event_type = 'pin_failed'
         AND created_at >= NOW() - INTERVAL '15 minutes'
         AND created_at > COALESCE(
           (SELECT MAX(created_at) FROM auth_events WHERE user_id = $1 AND event_type = 'pin_updated'),
           TO_TIMESTAMP(0)
         )`,
      [req.user.id]
    );
    const dbFails = Number(dbFailRows[0]?.fail_count || 0);
    if (dbFails >= 5) {
      const retryAfterSeconds = Math.max(1, Number(dbFailRows[0]?.retry_sec || 60));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({
        error: `Too many incorrect PIN attempts. Try again in ${Math.ceil(
          retryAfterSeconds / 60
        )} minute(s).`,
        retryAfterSeconds,
      });
    }

    const pin = String(req.body.pin || '').trim();
    const { rows } = await query('SELECT pin_enabled, pin_hash FROM users WHERE id = $1', [
      req.user.id,
    ]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    const { pin_enabled: pinEnabled, pin_hash: pinHash } = rows[0];
    if (!pinEnabled || !pinHash) {
      return res.json({ valid: true });
    }
    const valid = await bcrypt.compare(pin, pinHash);
    if (!valid) {
      const failure = pinFailureTracker.recordFailure(req.user.id);
      await recordAuthEvent({
        userId: req.user.id,
        email: req.user.email,
        eventType: 'pin_failed',
        req,
        reason: 'Incorrect 4-digit PIN',
      });
      if (failure.blocked) {
        res.setHeader('Retry-After', String(failure.retryAfterSeconds));
        return res.status(429).json({
          error: `Too many incorrect PIN attempts. Try again in ${Math.ceil(
            failure.retryAfterSeconds / 60
          )} minute(s).`,
          valid: false,
          attemptsRemaining: 0,
          retryAfterSeconds: failure.retryAfterSeconds,
        });
      }
      return res.json({ valid: false, attemptsRemaining: failure.remaining });
    }

    pinFailureTracker.clear(req.user.id);
    return res.json({ valid: true });
  } catch (err) {
    return next(err);
  }
}

async function getSecurityActivityHandler(req, res, next) {
  try {
    const activity = await getSecurityActivity(req.user.id);
    return res.json(activity);
  } catch (err) {
    return next(err);
  }
}

async function exportBackup(req, res, next) {
  try {
    const userId = req.user.id;
    const [userRes, banksRes, catsRes, txRes] = await Promise.all([
      query('SELECT currency, theme, biometric_enabled FROM users WHERE id = $1', [userId]),
      query(
        'SELECT bank_name, account_number_masked, account_type, tracking_enabled FROM bank_accounts WHERE user_id = $1 ORDER BY id ASC',
        [userId]
      ),
      query(
        'SELECT name, icon, color, is_default, keywords FROM categories WHERE user_id = $1 ORDER BY id ASC',
        [userId]
      ),
      query(
        `SELECT t.*, c.name AS category_name
         FROM transactions t
         LEFT JOIN categories c ON t.category_id = c.id
         WHERE t.user_id = $1
         ORDER BY t.transaction_date ASC, t.id ASC`,
        [userId]
      ),
    ]);

    const userRow = userRes.rows[0] || {};
    return res.json({
      version: '1.0',
      app: 'CashCue',
      exportedAt: new Date().toISOString(),
      preferences: {
        currency: userRow.currency || 'INR',
        theme: userRow.theme || 'light',
        biometricEnabled: Boolean(userRow.biometric_enabled),
      },
      bankAccounts: banksRes.rows.map((b) => ({
        bankName: b.bank_name,
        accountNumberMasked: b.account_number_masked,
        accountType: b.account_type,
        trackingEnabled: Boolean(b.tracking_enabled),
      })),
      categories: catsRes.rows.map((c) => ({
        name: c.name,
        icon: c.icon,
        color: c.color,
        isDefault: Boolean(c.is_default),
        keywords: c.keywords || [],
      })),
      transactions: txRes.rows.map((t) => ({
        type: t.type,
        amount: Number(t.amount),
        bankName: t.bank_name,
        accountNumberMasked: t.account_number_masked,
        categoryName: t.category_name || 'Others',
        transactionDate: t.transaction_date,
        upiReference: t.upi_reference || '',
        counterparty: t.counterparty || '',
        paymentApp: t.payment_app || '',
        description: t.description || '',
        source: t.source || 'manual',
        rawNotification: t.raw_notification || '',
        notificationHash: t.notification_hash || null,
      })),
    });
  } catch (err) {
    return next(err);
  }
}

async function restoreBackup(req, res, next) {
  const client = await pool.connect();
  try {
    const userId = req.user.id;
    const backup = req.body || {};

    if (!backup || !Array.isArray(backup.transactions) || !Array.isArray(backup.categories)) {
      return res.status(400).json({ error: 'Invalid CashCue backup JSON format' });
    }

    await client.query('BEGIN');

    if (backup.preferences) {
      const currency = backup.preferences.currency || 'INR';
      const theme = backup.preferences.theme === 'dark' ? 'dark' : 'light';
      await client.query(
        'UPDATE users SET currency = $1, theme = $2, updated_at = NOW() WHERE id = $3',
        [currency, theme, userId]
      );
    }

    // Restore categories
    const categoryIdByName = new Map();
    for (const c of backup.categories) {
      if (!c.name) continue;
      const { rows } = await client.query(
        `INSERT INTO categories (user_id, name, icon, color, is_default, keywords)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (user_id, name) DO UPDATE
           SET icon = EXCLUDED.icon,
               color = EXCLUDED.color,
               keywords = EXCLUDED.keywords
         RETURNING id, name`,
        [
          userId,
          String(c.name).trim(),
          c.icon || 'tag',
          c.color || '#64748b',
          Boolean(c.isDefault),
          Array.isArray(c.keywords) ? c.keywords : [],
        ]
      );
      categoryIdByName.set(rows[0].name.toLowerCase(), rows[0].id);
    }

    const allCats = await client.query('SELECT id, name FROM categories WHERE user_id = $1', [userId]);
    for (const row of allCats.rows) {
      categoryIdByName.set(row.name.toLowerCase(), row.id);
    }

    // Restore bank accounts
    const bankIdByKey = new Map();
    for (const b of backup.bankAccounts || []) {
      if (!b.bankName) continue;
      const masked = b.accountNumberMasked || 'XXXX0000';
      const { rows } = await client.query(
        `INSERT INTO bank_accounts (user_id, bank_name, account_number_masked, account_type, tracking_enabled)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (user_id, bank_name, account_number_masked) DO UPDATE
           SET account_type = EXCLUDED.account_type,
               tracking_enabled = EXCLUDED.tracking_enabled,
               updated_at = NOW()
         RETURNING id`,
        [
          userId,
          String(b.bankName).trim(),
          masked,
          b.accountType || 'Savings',
          b.trackingEnabled !== undefined ? Boolean(b.trackingEnabled) : true,
        ]
      );
      bankIdByKey.set(`${String(b.bankName).trim().toLowerCase()}|${masked}`, rows[0].id);
    }

    let restoredTransactions = 0;
    for (const t of backup.transactions) {
      if ((t.type !== 'debit' && t.type !== 'credit') || !(Number(t.amount) > 0)) continue;
      const catId =
        categoryIdByName.get(String(t.categoryName || 'others').toLowerCase()) ||
        categoryIdByName.get('others') ||
        null;
      const bankKey = `${String(t.bankName || '').trim().toLowerCase()}|${t.accountNumberMasked || 'XXXX0000'}`;
      const bankId = bankIdByKey.get(bankKey) || null;

      // Avoid duplicates for same notificationHash or exact manual signature
      if (t.notificationHash) {
        const dup = await client.query(
          'SELECT id FROM transactions WHERE user_id = $1 AND notification_hash = $2',
          [userId, t.notificationHash]
        );
        if (dup.rows.length > 0) continue;
      } else {
        const dupManual = await client.query(
          `SELECT id FROM transactions
           WHERE user_id = $1 AND type = $2 AND amount = $3 AND transaction_date = $4 AND COALESCE(upi_reference, '') = $5`,
          [userId, t.type, t.amount, t.transactionDate, t.upiReference || '']
        );
        if (dupManual.rows.length > 0) continue;
      }

      await client.query(
        `INSERT INTO transactions (
          user_id, bank_account_id, category_id, type, amount, bank_name,
          account_number_masked, transaction_date, upi_reference, counterparty,
          payment_app, description, source, raw_notification, notification_hash
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
        [
          userId,
          bankId,
          catId,
          t.type,
          Number(t.amount),
          t.bankName || 'Unknown Bank',
          t.accountNumberMasked || '',
          t.transactionDate || new Date().toISOString(),
          t.upiReference || '',
          t.counterparty || '',
          t.paymentApp || '',
          t.description || '',
          t.source === 'notification' ? 'notification' : 'manual',
          t.rawNotification || '',
          t.notificationHash || null,
        ]
      );
      restoredTransactions++;
    }

    await client.query('COMMIT');
    return res.json({
      message: 'Backup restored successfully',
      restoredTransactions,
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return next(err);
  } finally {
    client.release();
  }
}

module.exports = {
  getSettings,
  updateProfile,
  updatePreferences,
  updatePin,
  verifyPin,
  getSecurityActivityHandler,
  exportBackup,
  restoreBackup,
};
