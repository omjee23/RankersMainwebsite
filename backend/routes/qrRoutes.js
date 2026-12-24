const express = require('express');
const router = express.Router();
const {
  listQrCodes,
  previewQrCode,
  createQrCode,
  deleteQrCode
} = require('../controllers/qrController');
const { authMiddleware } = require('../middlewares/authMiddleware');
const { roleMiddleware } = require('../middlewares/roleMiddleware');

const adminOnly = [authMiddleware, roleMiddleware(['admin', 'superadmin', 'teacher'])];

router.get('/', ...adminOnly, listQrCodes);
router.post('/preview', ...adminOnly, previewQrCode);
router.post('/', ...adminOnly, createQrCode);
router.delete('/:id', ...adminOnly, deleteQrCode);

module.exports = router;
