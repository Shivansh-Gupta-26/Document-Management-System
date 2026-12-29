const express = require('express');
const router = express.Router();
const { listActivities } = require('../controllers/activityController');
const { protect } = require('../middleware/auth');

router.use(protect);
router.get('/', listActivities);

module.exports = router;
