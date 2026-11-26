const express = require('express');
const {
  getDailyReport,
  getMonthlyReport,
  getCategoryReport,
  exportCsv,
  exportExcel,
  exportPdf,
  getInsights,
} = require('../controllers/reportController');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

router.use(authMiddleware);
router.get('/daily', getDailyReport);
router.get('/monthly', getMonthlyReport);
router.get('/categories', getCategoryReport);
router.get('/insights', getInsights);
router.get('/export/csv', exportCsv);
router.get('/export/excel', exportExcel);
router.get('/export/pdf', exportPdf);

module.exports = router;
