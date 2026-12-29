const express = require('express');
const router = express.Router();
const folderController = require('../controllers/folderController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.get('/', folderController.listFolders);
router.post('/', folderController.createFolder);
router.post('/move-document', folderController.moveDocumentToFolder);
router.get('/:id', folderController.getFolderById);
router.put('/:id', folderController.updateFolder);
router.delete('/:id', folderController.deleteFolder);

module.exports = router;
