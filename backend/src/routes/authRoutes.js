const express = require('express');
const {
  register,
  login,
  getMe,
  refreshToken,
  logoutAllSessions,
  requestPasswordReset,
  verifyPasswordResetOtp,
  resetPassword,
} = require('../controllers/authController');
const { authMiddleware } = require('../middleware/auth');
const {
  loginRateLimiter,
  registerRateLimiter,
  otpRateLimiter,
} = require('../middleware/rateLimiter');

const router = express.Router();

router.post('/register', registerRateLimiter, register);
router.post('/login', loginRateLimiter, login);
router.post('/forgot-password/request', otpRateLimiter, requestPasswordReset);
router.post('/forgot-password/verify', otpRateLimiter, verifyPasswordResetOtp);
router.post('/forgot-password/reset', otpRateLimiter, resetPassword);
router.get('/me', authMiddleware, getMe);
router.post('/refresh', authMiddleware, refreshToken);
router.post('/logout-all', authMiddleware, logoutAllSessions);

module.exports = router;
