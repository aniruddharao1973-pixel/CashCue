const express = require('express');
const {
  getDailyReport,
  getMonthlyReport,
  getCategoryReport,
  exportCsv,
  exportExcel,
} = require('../controllers/reportController');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

router.use(authMiddleware);
router.get('/daily', getDailyReport);
router.get('/monthly', getMonthlyReport);
router.get('/categories', getCategoryReport);
router.get('/export/csv', exportCsv);
router.get('/export/excel', exportExcel);

module.exports = router;
