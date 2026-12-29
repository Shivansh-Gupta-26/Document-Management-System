const mongoose = require('mongoose');
const Folder = require('../models/Folder');
const Document = require('../models/Document');
const AppError = require('../utils/AppError');
const { sanitizeDisplayName } = require('../utils/fileUtils');
const { logActivity } = require('../services/activityService');

const buildTree = (folders) => {
  const map = new Map();
  const roots = [];

  folders.forEach((f) => {
    map.set(f._id.toString(), { ...f, children: [] });
  });

  folders.forEach((f) => {
    const node = map.get(f._id.toString());
    if (f.parentFolder && map.has(f.parentFolder.toString())) {
      map.get(f.parentFolder.toString()).children.push(node);
    } else {
      roots.push(node);
    }
  });

  return roots;
};

const listFolders = async (req, res, next) => {
  try {
    const { search, parentId, tree } = req.query;
    const filter = { owner: req.user._id, isDeleted: false };

    if (typeof search === 'string' && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.name = new RegExp(escaped, 'i');
    } else if (parentId !== undefined) {
      if (parentId === 'root' || parentId === 'null' || parentId === '') {
        filter.parentFolder = null;
      } else if (typeof parentId === 'string' && mongoose.Types.ObjectId.isValid(parentId)) {
        filter.parentFolder = new mongoose.Types.ObjectId(parentId);
      } else {
        return next(new AppError('Invalid parent folder ID.', 400, 'INVALID_ID'));
      }
    }

    const [folders, docCounts] = await Promise.all([
      Folder.find(filter).sort({ name: 1 }).lean(),
      Document.aggregate([
        { $match: { owner: req.user._id, isDeleted: false, folder: { $ne: null } } },
        { $group: { _id: '$folder', count: { $sum: 1 } } },
      ]),
    ]);

    const countMap = new Map();
    docCounts.forEach((c) => countMap.set(c._id.toString(), c.count));

    const enriched = folders.map((f) => ({
      ...f,
      documentCount: countMap.get(f._id.toString()) || 0,
    }));

    res.json({
      success: true,
      folders: enriched,
      ...(tree === 'true' ? { tree: buildTree(enriched) } : {}),
    });
  } catch (err) {
    next(err);
  }
};

const createFolder = async (req, res, next) => {
  try {
    const { name, parentFolderId, color } = req.body || {};
    if (!name || typeof name !== 'string' || !name.trim()) {
      return next(new AppError('Folder name is required.', 400, 'VALIDATION_ERROR'));
    }

    const cleanName = sanitizeDisplayName(name).slice(0, 100);
    let parent = null;
    let folderPath = `/${cleanName}`;

    if (parentFolderId && parentFolderId !== 'root' && parentFolderId !== 'null') {
      if (!mongoose.Types.ObjectId.isValid(parentFolderId)) {
        return next(new AppError('Invalid parent folder ID.', 400, 'INVALID_ID'));
      }
      parent = await Folder.findOne({
        _id: parentFolderId,
        owner: req.user._id,
        isDeleted: false,
      });
      if (!parent) {
        return next(new AppError('Parent folder not found.', 404, 'FOLDER_NOT_FOUND'));
      }
      folderPath = `${parent.path}/${cleanName}`;
    }

    const duplicate = await Folder.findOne({
      owner: req.user._id,
      parentFolder: parent ? parent._id : null,
      name: cleanName,
      isDeleted: false,
    });
    if (duplicate) {
      return next(
        new AppError('A folder with this name already exists here.', 409, 'FOLDER_EXISTS')
      );
    }

    const folder = await Folder.create({
      name: cleanName,
      owner: req.user._id,
      parentFolder: parent ? parent._id : null,
      path: folderPath,
      color: /^#[0-9A-Fa-f]{6}$/.test(color || '') ? color : '#4F46E5',
    });

    await logActivity({
      req,
      action: 'FOLDER_CREATED',
      targetType: 'folder',
      targetId: folder._id,
      targetName: folder.name,
      details: `Created folder at ${folder.path}`,
    });

    res.status(201).json({
      success: true,
      message: 'Folder created successfully.',
      folder: { ...folder.toObject(), documentCount: 0 },
    });
  } catch (err) {
    next(err);
  }
};

const getFolderBreadcrumbs = async (folder, ownerId) => {
  const crumbs = [];
  let current = folder;
  let depth = 0;
  while (current && depth < 20) {
    crumbs.unshift({ _id: current._id, name: current.name });
    if (!current.parentFolder) break;
    current = await Folder.findOne({ _id: current.parentFolder, owner: ownerId }).lean();
    depth++;
  }
  return crumbs;
};

const getFolderById = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(new AppError('Invalid folder ID.', 400, 'INVALID_ID'));
    }

    const folder = await Folder.findOne({
      _id: req.params.id,
      owner: req.user._id,
      isDeleted: false,
    }).lean();

    if (!folder) {
      return next(new AppError('Folder not found.', 404, 'FOLDER_NOT_FOUND'));
    }

    const [subfolders, documents, breadcrumbs] = await Promise.all([
      Folder.find({ owner: req.user._id, parentFolder: folder._id, isDeleted: false })
        .sort({ name: 1 })
        .lean(),
      Document.find({ owner: req.user._id, folder: folder._id, isDeleted: false })
        .sort({ lastModifiedAt: -1 })
        .select('-extractedText')
        .lean(),
      getFolderBreadcrumbs(folder, req.user._id),
    ]);

    res.json({
      success: true,
      folder,
      subfolders,
      documents,
      breadcrumbs,
    });
  } catch (err) {
    next(err);
  }
};

const updateFolder = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(new AppError('Invalid folder ID.', 400, 'INVALID_ID'));
    }

    const folder = await Folder.findOne({
      _id: req.params.id,
      owner: req.user._id,
      isDeleted: false,
    });
    if (!folder) {
      return next(new AppError('Folder not found.', 404, 'FOLDER_NOT_FOUND'));
    }

    const { name, color } = req.body || {};
    const oldPath = folder.path;

    if (typeof name === 'string' && name.trim()) {
      const cleanName = sanitizeDisplayName(name).slice(0, 100);
      const conflict = await Folder.findOne({
        owner: req.user._id,
        parentFolder: folder.parentFolder,
        name: cleanName,
        isDeleted: false,
        _id: { $ne: folder._id },
      });
      if (conflict) {
        return next(
          new AppError('Another folder with this name already exists here.', 409, 'FOLDER_EXISTS')
        );
      }
      folder.name = cleanName;
      const parentPath = oldPath.includes('/')
        ? oldPath.slice(0, oldPath.lastIndexOf('/'))
        : '';
      folder.path = `${parentPath}/${cleanName}`;
    }

    if (/^#[0-9A-Fa-f]{6}$/.test(color || '')) {
      folder.color = color;
    }

    await folder.save();

    // Update descendant paths if renamed
    if (oldPath !== folder.path) {
      const descendants = await Folder.find({
        owner: req.user._id,
        path: new RegExp(`^${oldPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/`),
      });
      for (const child of descendants) {
        child.path = child.path.replace(oldPath, folder.path);
        await child.save();
      }
    }

    await logActivity({
      req,
      action: 'FOLDER_RENAMED',
      targetType: 'folder',
      targetId: folder._id,
      targetName: folder.name,
      details: `Updated folder "${folder.name}"`,
    });

    res.json({ success: true, message: 'Folder updated successfully.', folder });
  } catch (err) {
    next(err);
  }
};

const collectDescendantIds = async (rootId, ownerId) => {
  const allIds = [rootId];
  const visited = new Set([rootId.toString()]);
  let queue = [rootId];
  while (queue.length > 0) {
    const children = await Folder.find({
      parentFolder: { $in: queue },
      owner: ownerId,
      isDeleted: false,
    })
      .select('_id')
      .lean();
    queue = children
      .map((c) => c._id)
      .filter((id) => {
        const key = id.toString();
        if (visited.has(key)) return false;
        visited.add(key);
        return true;
      });
    allIds.push(...queue);
  }
  return allIds;
};

const deleteFolder = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(new AppError('Invalid folder ID.', 400, 'INVALID_ID'));
    }

    const folder = await Folder.findOne({
      _id: req.params.id,
      owner: req.user._id,
      isDeleted: false,
    });
    if (!folder) {
      return next(new AppError('Folder not found.', 404, 'FOLDER_NOT_FOUND'));
    }

    const folderIds = await collectDescendantIds(folder._id, req.user._id);
    const now = new Date();

    // Soft delete folder & descendants, and move contained documents to Trash (or root if requested)
    const moveDocsToRoot = req.query.moveDocsToRoot === 'true';
    await Folder.updateMany(
      { _id: { $in: folderIds } },
      { isDeleted: true, deletedAt: now }
    );

    if (moveDocsToRoot) {
      await Document.updateMany(
        { owner: req.user._id, folder: { $in: folderIds }, isDeleted: false },
        { folder: null }
      );
    } else {
      await Document.updateMany(
        { owner: req.user._id, folder: { $in: folderIds }, isDeleted: false },
        { isDeleted: true, deletedAt: now, isFavorite: false }
      );
    }

    await logActivity({
      req,
      action: 'FOLDER_DELETED',
      targetType: 'folder',
      targetId: folder._id,
      targetName: folder.name,
      details: `Deleted folder (${folderIds.length} folder(s) affected)`,
    });

    res.json({
      success: true,
      message: 'Folder deleted successfully.',
      deletedFolders: folderIds.length,
    });
  } catch (err) {
    next(err);
  }
};

const moveDocumentToFolder = async (req, res, next) => {
  try {
    const { documentId, folderId } = req.body || {};
    if (!mongoose.Types.ObjectId.isValid(documentId)) {
      return next(new AppError('Invalid document ID.', 400, 'INVALID_ID'));
    }

    const doc = await Document.findOne({
      _id: documentId,
      owner: req.user._id,
      isDeleted: false,
    });
    if (!doc) {
      return next(new AppError('Document not found.', 404, 'DOCUMENT_NOT_FOUND'));
    }

    let targetFolder = null;
    if (folderId && folderId !== 'root' && folderId !== 'null') {
      if (!mongoose.Types.ObjectId.isValid(folderId)) {
        return next(new AppError('Invalid folder ID.', 400, 'INVALID_ID'));
      }
      targetFolder = await Folder.findOne({
        _id: folderId,
        owner: req.user._id,
        isDeleted: false,
      });
      if (!targetFolder) {
        return next(new AppError('Target folder not found.', 404, 'FOLDER_NOT_FOUND'));
      }
    }

    doc.folder = targetFolder ? targetFolder._id : null;
    doc.lastModifiedAt = new Date();
    await doc.save();

    await logActivity({
      req,
      action: 'DOCUMENT_MOVED',
      targetType: 'document',
      targetId: doc._id,
      targetName: doc.title,
      details: targetFolder ? `Moved to "${targetFolder.name}"` : 'Moved to root',
    });

    res.json({
      success: true,
      message: targetFolder
        ? `Moved "${doc.title}" to "${targetFolder.name}".`
        : `Moved "${doc.title}" to root.`,
      document: doc,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  listFolders,
  createFolder,
  getFolderById,
  updateFolder,
  deleteFolder,
  moveDocumentToFolder,
};
