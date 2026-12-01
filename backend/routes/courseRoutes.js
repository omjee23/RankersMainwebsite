const express = require('express');
const router = express.Router();
const courseController = require('../controllers/courseController');
const { authMiddleware } = require('../middlewares/authMiddleware');
const { roleMiddleware } = require('../middlewares/roleMiddleware');

// Public endpoints
router.get('/', courseController.getAllCourses);
router.get('/:id', courseController.getCourseById);

// Admin endpoints
const adminOnly = [authMiddleware, roleMiddleware(['admin', 'superadmin', 'teacher'])];
router.post('/', ...adminOnly, courseController.createCourse);
router.put('/:id', ...adminOnly, courseController.updateCourse);
router.delete('/:id', ...adminOnly, courseController.deleteCourse);
router.post('/reset', ...adminOnly, courseController.resetCourses);

module.exports = router;
