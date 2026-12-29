const express = require('express');
const router = express.Router();
const docController = require('../controllers/documentController');
const { protect } = require('../middleware/auth');
const { uploadSingle, uploadMultiple } = require('../middleware/upload');

router.use(protect);

router.get('/', docController.listDocuments);
router.get('/duplicates', docController.findDuplicates);
router.delete('/trash/empty', docController.emptyTrash);

router.post('/upload', uploadSingle, docController.uploadDocuments);
router.post('/upload-multiple', uploadMultiple, docController.uploadDocuments);

router.get('/:id', docController.getDocumentById);
router.put('/:id', docController.updateDocument);
router.get('/:id/download', docController.downloadDocument);
router.get('/:id/preview', docController.previewDocument);
router.patch('/:id/favorite', docController.toggleFavorite);
router.delete('/:id', docController.softDeleteDocument);
router.post('/:id/restore', docController.restoreDocument);
router.delete('/:id/permanent', docController.permanentDeleteDocument);

// Versions
router.get('/:id/versions', docController.listVersions);
router.post('/:id/versions', uploadSingle, docController.uploadNewVersion);
router.get('/:id/versions/:versionId/download', docController.downloadVersion);
router.post('/:id/versions/:versionId/restore', docController.restoreVersion);

module.exports = router;
