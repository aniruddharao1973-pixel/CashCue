const allStores = [];

function createRateLimiter({ windowMs, max, keyGenerator, message }) {
  const hits = new Map();
  allStores.push(hits);

  const cleanup = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [k, timestamps] of hits.entries()) {
      const fresh = timestamps.filter((t) => t > cutoff);
      if (fresh.length === 0) hits.delete(k);
      else hits.set(k, fresh);
    }
  }, Math.min(windowMs, 60000));
  if (typeof cleanup.unref === 'function') cleanup.unref();

  return function rateLimiterMiddleware(req, res, next) {
    const now = Date.now();
    const cutoff = now - windowMs;
    const key = String(keyGenerator ? keyGenerator(req) : req.ip || 'unknown');
    const recent = (hits.get(key) || []).filter((t) => t > cutoff);

    if (recent.length >= max) {
      const oldest = recent[0];
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      res.setHeader('RateLimit-Limit', String(max));
      res.setHeader('RateLimit-Remaining', '0');
      res.setHeader('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({
        error: typeof message === 'function' ? message(retryAfterSeconds) : message,
        retryAfterSeconds,
      });
    }

    recent.push(now);
    hits.set(key, recent);
    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(Math.max(0, max - recent.length)));
    return next();
  };
}

function normalizeEmailFromBody(req) {
  return String(req.body?.email || '').trim().toLowerCase();
}

function normalizeIdentifierFromBody(req) {
  return String(req.body?.identifier || req.body?.email || '').trim().toLowerCase();
}

const loginRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyGenerator: (req) => `${req.ip || 'unknown'}:${normalizeEmailFromBody(req)}`,
  message: (sec) =>
    `Too many login attempts. Please wait ${Math.ceil(sec / 60)} minute(s) or reset your password.`,
});

const registerRateLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 10,
  keyGenerator: (req) => req.ip || 'unknown',
  message: (sec) =>
    `Too many registration attempts from this network. Try again in ${Math.ceil(sec / 60)} minute(s).`,
});

const otpRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 8,
  keyGenerator: (req) => `${req.ip || 'unknown'}:${normalizeIdentifierFromBody(req)}`,
  message: (sec) =>
    `Too many OTP requests. Please wait ${Math.ceil(sec / 60)} minute(s) before trying again.`,
});

// Failure-only tracker for 4-digit PIN verification (max 5 failed attempts per 15 min)
const PIN_WINDOW_MS = 15 * 60 * 1000;
const PIN_MAX_FAILURES = 5;
const pinFailureStore = new Map();
allStores.push(pinFailureStore);

const pinCleanup = setInterval(() => {
  const cutoff = Date.now() - PIN_WINDOW_MS;
  for (const [k, timestamps] of pinFailureStore.entries()) {
    const fresh = timestamps.filter((t) => t > cutoff);
    if (fresh.length === 0) pinFailureStore.delete(k);
    else pinFailureStore.set(k, fresh);
  }
}, 60000);
if (typeof pinCleanup.unref === 'function') pinCleanup.unref();

const pinFailureTracker = {
  check(userId) {
    const now = Date.now();
    const cutoff = now - PIN_WINDOW_MS;
    const recent = (pinFailureStore.get(String(userId)) || []).filter((t) => t > cutoff);
    pinFailureStore.set(String(userId), recent);
    if (recent.length >= PIN_MAX_FAILURES) {
      const retryAfterSeconds = Math.max(1, Math.ceil((recent[0] + PIN_WINDOW_MS - now) / 1000));
      return { blocked: true, retryAfterSeconds, remaining: 0 };
    }
    return { blocked: false, retryAfterSeconds: 0, remaining: PIN_MAX_FAILURES - recent.length };
  },
  recordFailure(userId) {
    const now = Date.now();
    const cutoff = now - PIN_WINDOW_MS;
    const recent = (pinFailureStore.get(String(userId)) || []).filter((t) => t > cutoff);
    recent.push(now);
    pinFailureStore.set(String(userId), recent);
    const remaining = Math.max(0, PIN_MAX_FAILURES - recent.length);
    const retryAfterSeconds =
      recent.length >= PIN_MAX_FAILURES
        ? Math.max(1, Math.ceil((recent[0] + PIN_WINDOW_MS - now) / 1000))
        : 0;
    return { blocked: recent.length >= PIN_MAX_FAILURES, retryAfterSeconds, remaining };
  },
  clear(userId) {
    pinFailureStore.delete(String(userId));
  },
};

function resetAllRateLimiters() {
  for (const store of allStores) {
    store.clear();
  }
}

module.exports = {
  createRateLimiter,
  loginRateLimiter,
  registerRateLimiter,
  otpRateLimiter,
  pinFailureTracker,
  resetAllRateLimiters,
};
