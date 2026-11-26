const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool, query } = require('../config/db');
const { seedDefaultCategoriesForUser } = require('../services/userProvisioner');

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
    createdAt: row.created_at,
  };
}

function signToken(user) {
  return jwt.sign(
    { userId: user.id, email: user.email },
    process.env.JWT_SECRET || 'cashcue_dev_fallback_secret',
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

async function register(req, res, next) {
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

    const passwordHash = await bcrypt.hash(password, 10);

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
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const userRow = rows[0];
    const match = await bcrypt.compare(password, userRow.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = signToken(userRow);
    return res.json({
      token,
      user: serializeUser(userRow),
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

module.exports = { register, login, getMe, serializeUser };
