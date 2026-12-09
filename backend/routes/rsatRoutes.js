const express = require('express');
const router = express.Router();
const {
  registerRSAT,
  getMyRSAT,
  checkRsatFeeStatus,
  scheduleRsatSlot,
  getRsatNotifications,
  getRSATCommandCenterData,
  createRSATPaper,
  updateRSATPaper,
  setActiveRSATPaper,
  deleteRSATPaper,
  updateRSATCandidate,
  deleteRSATCandidate
} = require('../controllers/rsatController');
const { authMiddleware, optionalAuthMiddleware } = require('../middlewares/authMiddleware');
const { roleMiddleware } = require('../middlewares/roleMiddleware');

router.post('/register', optionalAuthMiddleware, registerRSAT);
router.get('/my-status', authMiddleware, getMyRSAT);
router.get('/check-status/:mobile', checkRsatFeeStatus);
router.post('/schedule-slot', optionalAuthMiddleware, scheduleRsatSlot);
router.get('/notifications', optionalAuthMiddleware, getRsatNotifications);

// Unified RSAT Command Centre (Admin)
const adminOnly = [authMiddleware, roleMiddleware(['admin', 'superadmin', 'teacher'])];
router.get('/command-center', ...adminOnly, getRSATCommandCenterData);
router.post('/create-paper', ...adminOnly, createRSATPaper);
router.put('/paper/:id', ...adminOnly, updateRSATPaper);
router.put('/set-active-paper/:id', ...adminOnly, setActiveRSATPaper);
router.delete('/paper/:id', ...adminOnly, deleteRSATPaper);
router.put('/candidate/:id', ...adminOnly, updateRSATCandidate);
router.delete('/candidate/:id', ...adminOnly, deleteRSATCandidate);

module.exports = router;
