const express = require('express');
const router = express.Router();
const aiController = require('../controllers/aiController');
const { protect } = require('../middleware/auth');
const { aiLimiter } = require('../middleware/rateLimit');

router.use(protect);

router.get('/status', aiController.status);
router.get('/search', aiLimiter, aiController.semanticSearch);
router.post('/search', aiLimiter, aiController.semanticSearch);
router.post('/chat', aiLimiter, aiController.chat);
router.post('/summarize/:id', aiLimiter, aiController.summarize);
router.get('/related/:id', aiLimiter, aiController.relatedDocuments);
router.post('/ocr/:id', aiLimiter, aiController.runExtractionOcr);

module.exports = router;
