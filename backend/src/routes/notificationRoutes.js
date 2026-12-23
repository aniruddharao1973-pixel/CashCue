const express = require('express');
const {
  previewNotification,
  ingestNotification,
  getNotificationLogs,
} = require('../controllers/notificationController');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

router.use(authMiddleware);
router.post('/preview', previewNotification);
router.post('/ingest', ingestNotification);
router.get('/logs', getNotificationLogs);

module.exports = router;
