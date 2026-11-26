const express = require('express');
const {
  listBanks,
  createBank,
  updateBank,
  toggleBankTracking,
  getBankTransactions,
  deleteBank,
} = require('../controllers/bankController');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

router.use(authMiddleware);
router.get('/', listBanks);
router.post('/', createBank);
router.put('/:id', updateBank);
router.patch('/:id/tracking', toggleBankTracking);
router.get('/:id/transactions', getBankTransactions);
router.delete('/:id', deleteBank);

module.exports = router;
