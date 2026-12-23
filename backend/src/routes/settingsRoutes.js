const express = require('express');
const {
  getSettings,
  updateProfile,
  updatePreferences,
  updatePin,
  verifyPin,
  getSecurityActivityHandler,
  exportBackup,
  restoreBackup,
} = require('../controllers/settingsController');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

router.use(authMiddleware);
router.get('/', getSettings);
router.put('/profile', updateProfile);
router.put('/preferences', updatePreferences);
router.put('/pin', updatePin);
router.post('/pin/verify', verifyPin);
router.get('/security-activity', getSecurityActivityHandler);
router.get('/backup', exportBackup);
router.post('/restore', restoreBackup);

module.exports = router;
