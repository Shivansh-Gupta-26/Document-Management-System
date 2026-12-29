const express = require('express');
const router = express.Router();
const shareController = require('../controllers/shareController');
const { protect } = require('../middleware/auth');

// Public share link access (token-gated with expiration & revocation)
router.get('/public/:token', shareController.getShareLinkInfo);
router.get('/public/:token/file', shareController.downloadShareLinkFile);

// Protected sharing endpoints
router.use(protect);

router.get('/with-me', shareController.listSharedWithMe);
router.get('/by-me', shareController.listSharedByMe);
router.get('/document/:documentId', shareController.getDocumentShares);
router.post('/', shareController.shareWithUser);
router.post('/link', shareController.createShareLink);
router.patch('/:shareId', shareController.updateSharePermission);
router.delete('/:shareId', shareController.revokeShare);

module.exports = router;
