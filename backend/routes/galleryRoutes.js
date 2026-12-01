const express = require('express');
const router = express.Router();
const galleryController = require('../controllers/galleryController');
const { authMiddleware } = require('../middlewares/authMiddleware');
const { roleMiddleware } = require('../middlewares/roleMiddleware');

// Public route to fetch photos
router.get('/', galleryController.getAllGalleryPhotos);

// Admin routes to manage photos
const adminOnly = [authMiddleware, roleMiddleware(['admin', 'superadmin', 'teacher'])];
router.post('/', ...adminOnly, galleryController.createGalleryPhoto);
router.put('/:id', ...adminOnly, galleryController.updateGalleryPhoto);
router.delete('/:id', ...adminOnly, galleryController.deleteGalleryPhoto);

module.exports = router;
