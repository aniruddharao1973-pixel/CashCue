const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool, query } = require('../config/db');
const { getJwtSecret, getBcryptRounds } = require('../config/env');
const { seedDefaultCategoriesForUser } = require('../services/userProvisioner');
const { recordAuthEvent } = require('../services/securityAudit');

function serializeUser(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone || '',
    currency: row.currency || 'INR',
    theme: row.theme || 'light',
    pinEnabled: Boolean(row.pin_enabled),
    biometricEnabled: Boolean(row.biometric_enabled),
    notificationAccessEnabled: Boolean(row.notification_access_enabled),
    profilePhoto: row.profile_photo || '',
    autoLockSeconds: Number(row.auto_lock_seconds ?? 60),
    createdAt: row.created_at,
  };
}

function signToken(user) {
  return jwt.sign(
    { userId: user.id, email: user.email, tv: Number(user.token_version || 1) },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '30d' }
  );
}

function hashOtp(otp) {
  return crypto.createHash('sha256').update(String(otp)).digest('hex');
}

function maskTarget(value, isEmail) {
  if (isEmail) {
    const [local = '', domain = ''] = value.split('@');
    const maskedLocal = local.length <= 2 ? `${local[0] || '*'}*` : `${local.slice(0, 2)}***${local.slice(-1)}`;
    return `${maskedLocal}@${domain}`;
  }
  const digits = value.replace(/\D/g, '');
  return digits.length >= 4 ? `******${digits.slice(-4)}` : '****';
}

async function findUserByIdentifier(rawIdentifier) {
  const cleaned = String(rawIdentifier || '').trim();
  if (!cleaned) return null;

  if (cleaned.includes('@')) {
    const { rows } = await query('SELECT * FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1', [
      cleaned,
    ]);
    return rows[0] || null;
  }

  const digits = cleaned.replace(/\D/g, '');
  if (digits.length < 7) return null;
  const last10 = digits.slice(-10);
  const { rows } = await query(
    `SELECT * FROM users
     WHERE REGEXP_REPLACE(COALESCE(phone, ''), '[^0-9]', '', 'g') = $1
        OR RIGHT(REGEXP_REPLACE(COALESCE(phone, ''), '[^0-9]', '', 'g'), 10) = $2
     LIMIT 1`,
    [digits, last10]
  );
  return rows[0] || null;
}

async function dispatchOtpWebhook(userRow, otp) {
  const url = (process.env.OTP_WEBHOOK_URL || '').trim();
  if (!url) return false;
  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: userRow.email,
        phone: userRow.phone || '',
        otp,
        expiresInMinutes: 10,
      }),
    });
    return true;
  } catch (err) {
    console.error('[OTP] Webhook dispatch failed:', err.message);
    return false;
  }
}

async function register(req, res, next) {
  if (String(process.env.ALLOW_PUBLIC_REGISTRATION || '').toLowerCase() === 'false') {
    return res.status(403).json({
      error: 'Public registration is disabled on this server.',
    });
  }

  const requiredInvite = (process.env.INVITE_CODE || '').trim();
  if (requiredInvite) {
    const providedInvite = String(req.body.inviteCode || '').trim();
    const validInvite =
      providedInvite.length === requiredInvite.length &&
      crypto.timingSafeEqual(Buffer.from(providedInvite), Buffer.from(requiredInvite));
    if (!validInvite) {
      return res.status(403).json({ error: 'Valid invite code is required to register.' });
    }
  }

  const client = await pool.connect();
  try {
    const fullName = String(req.body.fullName || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const phone = String(req.body.phone || '').trim();

    if (!fullName || !email || password.length < 6) {
      return res.status(400).json({
        error: 'Full name, valid email, and password (at least 6 characters) are required',
      });
    }

    const existing = await client.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, getBcryptRounds());

    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO users (full_name, email, password_hash, phone)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [fullName, email, passwordHash, phone]
    );
    const userRow = rows[0];
    await seedDefaultCategoriesForUser(client, userRow.id);
    await client.query('COMMIT');

    await recordAuthEvent({
      userId: userRow.id,
      email: userRow.email,
      eventType: 'login_success',
      req,
      reason: 'Account created',
    });

    const token = signToken(userRow);
    return res.status(201).json({
      token,
      user: serializeUser(userRow),
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return next(err);
  } finally {
    client.release();
  }
}

async function login(req, res, next) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const { rows } = await query('SELECT * FROM users WHERE email = $1', [email]);
    if (rows.length === 0) {
      await recordAuthEvent({
        userId: null,
        email,
        eventType: 'login_failed',
        req,
        reason: 'Account not found',
      });
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const userRow = rows[0];
    const match = await bcrypt.compare(password, userRow.password_hash);
    if (!match) {
      await recordAuthEvent({
        userId: userRow.id,
        email: userRow.email,
        eventType: 'login_failed',
        req,
        reason: 'Incorrect password',
      });
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    await recordAuthEvent({
      userId: userRow.id,
      email: userRow.email,
      eventType: 'login_success',
      req,
      reason: 'Password sign-in',
    });

    const token = signToken(userRow);
    return res.json({
      token,
      user: serializeUser(userRow),
    });
  } catch (err) {
    return next(err);
  }
}

async function requestPasswordReset(req, res, next) {
  try {
    const identifier = String(req.body.identifier || '').trim();
    if (!identifier) {
      return res.status(400).json({ error: 'Please enter your registered email or phone number' });
    }

    const isProd = process.env.NODE_ENV === 'production';
    const userRow = await findUserByIdentifier(identifier);
    if (!userRow) {
      if (isProd) {
        return res.json({
          ok: true,
          message: 'If an account exists for that email or phone, a 6-digit OTP has been sent.',
          expiresInSeconds: 600,
        });
      }
      return res.status(404).json({
        error: 'No CashCue account found with that email or phone number',
      });
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = hashOtp(otp);

    // Mark previous unused OTPs for this user as expired/consumed
    await query(
      'UPDATE password_reset_otps SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL',
      [userRow.id]
    );

    await query(
      `INSERT INTO password_reset_otps (user_id, identifier, otp_hash, expires_at)
       VALUES ($1, $2, $3, NOW() + INTERVAL '10 minutes')`,
      [userRow.id, identifier.slice(0, 255), otpHash]
    );

    const webhookSent = await dispatchOtpWebhook(userRow, otp);
    if (isProd && !webhookSent) {
      return res.status(503).json({
        error: 'Password reset delivery is not configured on this server. Please contact the administrator.',
      });
    }

    const strictMode = isProd || (process.env.OTP_DELIVERY_MODE === 'strict' && webhookSent);
    const isEmailTarget = identifier.includes('@');
    const maskedTarget = maskTarget(isEmailTarget ? userRow.email : userRow.phone || identifier, isEmailTarget);

    const payload = {
      ok: true,
      message: `6-digit OTP generated for ${maskedTarget}`,
      maskedTarget,
      expiresInSeconds: 600,
      deliveryChannel: webhookSent ? 'webhook' : 'in_app',
    };
    if (!strictMode) {
      payload.demoOtp = otp;
    }

    return res.json(payload);
  } catch (err) {
    return next(err);
  }
}

async function verifyPasswordResetOtp(req, res, next) {
  try {
    const identifier = String(req.body.identifier || '').trim();
    const otp = String(req.body.otp || '').trim();

    if (!identifier || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({ error: 'Valid email/phone and 6-digit OTP are required' });
    }

    const userRow = await findUserByIdentifier(identifier);
    if (!userRow) {
      return res.status(400).json({ error: 'Invalid email/phone or OTP.' });
    }

    const { rows } = await query(
      `SELECT * FROM password_reset_otps
       WHERE user_id = $1 AND used_at IS NULL AND expires_at > NOW()
       ORDER BY created_at DESC, id DESC
       LIMIT 1`,
      [userRow.id]
    );

    if (rows.length === 0) {
      return res.status(400).json({ error: 'OTP has expired or was not requested. Request a new code.' });
    }

    const otpRow = rows[0];
    if (otpRow.attempts >= 5) {
      await query('UPDATE password_reset_otps SET used_at = NOW() WHERE id = $1', [otpRow.id]);
      return res.status(429).json({ error: 'Too many invalid OTP attempts. Please request a new OTP.' });
    }

    const providedHash = hashOtp(otp);
    const matches =
      providedHash.length === otpRow.otp_hash.length &&
      crypto.timingSafeEqual(Buffer.from(providedHash), Buffer.from(otpRow.otp_hash));

    if (!matches) {
      await query('UPDATE password_reset_otps SET attempts = attempts + 1 WHERE id = $1', [otpRow.id]);
      await recordAuthEvent({
        userId: userRow.id,
        email: userRow.email,
        eventType: 'login_failed',
        req,
        reason: 'Invalid reset OTP',
      });
      return res.status(400).json({ error: 'Incorrect 6-digit OTP. Please check and try again.' });
    }

    const resetToken = jwt.sign(
      { userId: userRow.id, otpId: otpRow.id, purpose: 'password_reset' },
      getJwtSecret(),
      { expiresIn: '10m' }
    );

    return res.json({
      verified: true,
      resetToken,
      email: userRow.email,
    });
  } catch (err) {
    return next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const resetToken = String(req.body.resetToken || '').trim();
    const newPassword = String(req.body.newPassword || '');
    const confirmPassword = String(req.body.confirmPassword || '');

    if (!resetToken) {
      return res.status(400).json({ error: 'Reset verification token is required' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match' });
    }

    let decoded;
    try {
      decoded = jwt.verify(resetToken, getJwtSecret());
    } catch {
      return res.status(401).json({ error: 'Reset session expired. Please verify OTP again.' });
    }

    if (decoded.purpose !== 'password_reset' || !decoded.userId || !decoded.otpId) {
      return res.status(400).json({ error: 'Invalid password reset token' });
    }

    const { rows: otpRows } = await query(
      `SELECT id FROM password_reset_otps
       WHERE id = $1 AND user_id = $2 AND used_at IS NULL AND expires_at > NOW()`,
      [decoded.otpId, decoded.userId]
    );
    if (otpRows.length === 0) {
      return res.status(400).json({ error: 'This reset session was already used or expired.' });
    }

    const passwordHash = await bcrypt.hash(newPassword, getBcryptRounds());
    const { rows: userRows } = await query(
      `UPDATE users
       SET password_hash = $1,
           token_version = token_version + 1,
           updated_at = NOW()
       WHERE id = $2
       RETURNING id, email`,
      [passwordHash, decoded.userId]
    );
    if (userRows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    await query('UPDATE password_reset_otps SET used_at = NOW() WHERE id = $1', [decoded.otpId]);

    await recordAuthEvent({
      userId: userRows[0].id,
      email: userRows[0].email,
      eventType: 'password_reset',
      req,
      reason: 'Password reset via OTP',
    });

    return res.json({
      ok: true,
      email: userRows[0].email,
      message: 'Password reset successfully. Sign in with your new password.',
    });
  } catch (err) {
    return next(err);
  }
}

async function getMe(req, res, next) {
  try {
    const { rows } = await query('SELECT * FROM users WHERE id = $1', [req.user.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    return res.json({ user: serializeUser(rows[0]) });
  } catch (err) {
    return next(err);
  }
}

async function refreshToken(req, res, next) {
  try {
    const { rows } = await query('SELECT * FROM users WHERE id = $1', [req.user.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    const userRow = rows[0];
    const token = signToken(userRow);
    return res.json({
      token,
      user: serializeUser(userRow),
    });
  } catch (err) {
    return next(err);
  }
}

async function logoutAllSessions(req, res, next) {
  try {
    await query(
      'UPDATE users SET token_version = token_version + 1, updated_at = NOW() WHERE id = $1',
      [req.user.id]
    );
    return res.json({ ok: true, message: 'All active sessions have been revoked.' });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  register,
  login,
  getMe,
  refreshToken,
  logoutAllSessions,
  serializeUser,
  requestPasswordReset,
  verifyPasswordResetOtp,
  resetPassword,
};
