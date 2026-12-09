const express = require('express');
const router = express.Router();
const {
  createQuestion,
  updateQuestion,
  deleteQuestion,
  batchSavePaperQuestions,
  getQuestions,
  bulkUploadCSV
} = require('../controllers/questionController');
const { authMiddleware } = require('../middlewares/authMiddleware');
const { roleMiddleware } = require('../middlewares/roleMiddleware');
const upload = require('../middlewares/uploadMiddleware');

const staffOnly = [authMiddleware, roleMiddleware(['admin', 'superadmin', 'teacher'])];

// Staff-only access guarantees students can never fetch answer keys from question endpoints
router.get('/', ...staffOnly, getQuestions);
router.post('/', ...staffOnly, createQuestion);
router.put('/:id', ...staffOnly, updateQuestion);
router.delete('/:id', ...staffOnly, deleteQuestion);
router.post('/paper/:testId/batch', ...staffOnly, batchSavePaperQuestions);
router.post(
  '/bulk-upload',
  ...staffOnly,
  upload.single('csvFile'),
  bulkUploadCSV
);

module.exports = router;
