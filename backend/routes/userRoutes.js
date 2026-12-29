const express = require('express');
const router = express.Router();
const { searchUsers, adminOverview } = require('../controllers/userController');
const { protect, requireRole } = require('../middleware/auth');

router.use(protect);
router.get('/search', searchUsers);
router.get('/admin/overview', requireRole('admin'), adminOverview);

module.exports = router;
