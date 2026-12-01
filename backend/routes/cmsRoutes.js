const express = require('express');
const router = express.Router();
const { getCMSContent, updateCMSContent, submitEnquiry, getEnquiries, updateEnquiry, deleteEnquiry } = require('../controllers/cmsController');
const { authMiddleware } = require('../middlewares/authMiddleware');
const { roleMiddleware } = require('../middlewares/roleMiddleware');

// Public read & enquiry submission
router.get('/', getCMSContent);
router.post('/enquiry', submitEnquiry);

// Admin update & enquiry management
router.put('/', authMiddleware, roleMiddleware(['admin', 'superadmin']), updateCMSContent);
router.get('/enquiries', authMiddleware, roleMiddleware(['admin', 'superadmin', 'teacher']), getEnquiries);
router.put('/enquiries/:id', authMiddleware, roleMiddleware(['admin', 'superadmin', 'teacher']), updateEnquiry);
router.delete('/enquiries/:id', authMiddleware, roleMiddleware(['admin', 'superadmin', 'teacher']), deleteEnquiry);

module.exports = router;
