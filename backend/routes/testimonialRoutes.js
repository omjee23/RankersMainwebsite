const express = require('express');
const router = express.Router();
const testimonialController = require('../controllers/testimonialController');
const { authMiddleware } = require('../middlewares/authMiddleware');
const { roleMiddleware } = require('../middlewares/roleMiddleware');

// Public route to fetch testimonials
router.get('/', testimonialController.getAllTestimonials);

// Admin routes
const adminOnly = [authMiddleware, roleMiddleware(['admin', 'superadmin', 'teacher'])];
router.post('/', ...adminOnly, testimonialController.createTestimonial);
router.put('/:id', ...adminOnly, testimonialController.updateTestimonial);
router.delete('/:id', ...adminOnly, testimonialController.deleteTestimonial);

module.exports = router;
