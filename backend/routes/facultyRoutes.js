const express = require('express');
const router = express.Router();
const {
  getAllFaculty,
  getFacultyById,
  createFaculty,
  updateFaculty,
  deleteFaculty,
  uploadFacultyPhoto
} = require('../controllers/facultyController');
const upload = require('../middlewares/uploadMiddleware');
const { authMiddleware } = require('../middlewares/authMiddleware');
const { roleMiddleware } = require('../middlewares/roleMiddleware');

// Public endpoints (Main Website & Student Portal)
router.get('/', getAllFaculty);
router.get('/:id', getFacultyById);

// Admin Management endpoints (Add, Edit, Delete, Photo Upload)
const adminOnly = [authMiddleware, roleMiddleware(['admin', 'superadmin', 'teacher'])];
router.post('/upload', ...adminOnly, upload.single('photo'), uploadFacultyPhoto);
router.post('/', ...adminOnly, createFaculty);
router.put('/:id', ...adminOnly, updateFaculty);
router.delete('/:id', ...adminOnly, deleteFaculty);

module.exports = router;

