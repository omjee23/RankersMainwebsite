const express = require('express');
const router = express.Router();
const {
  submitAdmission,
  getAllAdmissions,
  getAdmissionById,
  updateAdmission,
  deleteAdmission,
  exportAdmissionsCsv,
  generateStudentCredentials
} = require('../controllers/admissionController');
const { authMiddleware } = require('../middlewares/authMiddleware');
const { roleMiddleware } = require('../middlewares/roleMiddleware');

const adminOnly = [authMiddleware, roleMiddleware(['admin', 'superadmin', 'teacher'])];

// Public route to submit an admission form
router.post('/submit', submitAdmission);

// Admin route to export CSV/Excel
router.get('/export/csv', ...adminOnly, exportAdmissionsCsv);

// Admin route to generate student credentials (Rankers@XXXX) & enrol
router.post('/:id/generate-credentials', ...adminOnly, generateStudentCredentials);

// Admin routes to list, inspect, update, and delete
router.get('/', ...adminOnly, getAllAdmissions);
router.get('/:id', ...adminOnly, getAdmissionById);
router.put('/:id', ...adminOnly, updateAdmission);
router.delete('/:id', ...adminOnly, deleteAdmission);

module.exports = router;
