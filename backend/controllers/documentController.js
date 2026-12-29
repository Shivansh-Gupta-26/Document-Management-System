const mongoose = require('mongoose');
const Document = require('../models/Document');
const DocumentVersion = require('../models/DocumentVersion');
const Folder = require('../models/Folder');
const SharedDocument = require('../models/SharedDocument');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const {
  getExtension,
  normalizeMimeType,
  getFileCategory,
  generateStorageKey,
  sanitizeDisplayName,
  computeSha256,
  safeContentDisposition,
} = require('../utils/fileUtils');
const storageService = require('../services/storageService');
const { extractTextFromBuffer } = require('../services/extractionService');
const { buildDocumentChunks } = require('../services/aiService');
const { checkDocumentAccess } = require('../services/accessService');
const { logActivity } = require('../services/activityService');

const parseTags = (raw) => {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return Array.from(
      new Set(raw.map((t) => String(t).trim().toLowerCase()).filter(Boolean))
    ).slice(0, 20);
  }
  return Array.from(
    new Set(
      String(raw)
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean)
    )
  ).slice(0, 20);
};

const syncUserStorage = async (userId) => {
  const agg = await Document.aggregate([
    { $match: { owner: new mongoose.Types.ObjectId(userId) } },
    { $group: { _id: null, total: { $sum: '$size' } } },
  ]);
  const used = agg[0]?.total || 0;
  await User.findByIdAndUpdate(userId, { storageUsed: used });
  return used;
};

const processSingleUpload = async ({ file, req, folderId, description, tags, title }) => {
  const extension = getExtension(file.originalname);
  const mimeType = normalizeMimeType(file.originalname, file.mimetype);
  const category = getFileCategory(extension);
  const sha256Hash = computeSha256(file.buffer);
  const storageKey = generateStorageKey(file.originalname);

  // Check quota
  if (req.user.storageUsed + file.size > req.user.storageQuota) {
    throw new AppError(
      'Storage quota exceeded. Permanently delete unused files to free space.',
      413,
      'QUOTA_EXCEEDED'
    );
  }

  // Validate folder ownership if provided
  let validFolder = null;
  if (folderId && folderId !== 'null' && folderId !== 'root') {
    if (!mongoose.Types.ObjectId.isValid(folderId)) {
      throw new AppError('Invalid folder ID.', 400, 'INVALID_FOLDER');
    }
    validFolder = await Folder.findOne({
      _id: folderId,
      owner: req.user._id,
      isDeleted: false,
    });
    if (!validFolder) {
      throw new AppError('Target folder not found.', 404, 'FOLDER_NOT_FOUND');
    }
  }

  // Duplicate detection (active docs belonging to user with identical SHA-256)
  const duplicateMatch = await Document.findOne({
    owner: req.user._id,
    sha256Hash,
    isDeleted: false,
  })
    .select('_id title originalName createdAt')
    .lean();

  // Save file to configured storage provider
  const stored = await storageService.uploadFile({
    buffer: file.buffer,
    storageKey,
    mimeType,
  });

  // Extract readable text & build RAG chunks
  const extraction = await extractTextFromBuffer({
    buffer: file.buffer,
    extension,
    originalName: file.originalname,
  });

  const { chunks, embeddingProvider } = await buildDocumentChunks(extraction.text);

  const docTitle = title ? sanitizeDisplayName(title) : sanitizeDisplayName(file.originalname);

  const doc = await Document.create({
    title: docTitle,
    originalName: sanitizeDisplayName(file.originalname),
    storageKey: stored.storageKey,
    storageProvider: stored.provider,
    storageUrl: stored.storageUrl,
    mimeType,
    extension,
    category,
    size: file.size,
    sha256Hash,
    owner: req.user._id,
    folder: validFolder ? validFolder._id : null,
    description: String(description || '').trim().slice(0, 2000),
    tags: parseTags(tags),
    currentVersion: 1,
    extractedText: extraction.text.slice(0, 150000),
    textExtractedAt: extraction.text ? new Date() : null,
    ocrUsed: extraction.ocrUsed,
    ocrStatus: extraction.ocrStatus,
    extractionNote: extraction.note,
    chunks,
    embeddingProvider,
    isDuplicateOf: duplicateMatch ? duplicateMatch._id : null,
    lastAccessedAt: new Date(),
    lastModifiedAt: new Date(),
  });

  // Create initial version record
  await DocumentVersion.create({
    document: doc._id,
    versionNumber: 1,
    originalName: doc.originalName,
    storageKey: doc.storageKey,
    storageProvider: doc.storageProvider,
    storageUrl: doc.storageUrl,
    mimeType: doc.mimeType,
    size: doc.size,
    sha256Hash: doc.sha256Hash,
    uploadedBy: req.user._id,
    changeNote: 'Initial upload',
    extractedText: doc.extractedText,
  });

  await syncUserStorage(req.user._id);

  await logActivity({
    req,
    action: 'DOCUMENT_UPLOADED',
    targetType: 'document',
    targetId: doc._id,
    targetName: doc.title,
    details: duplicateMatch
      ? `Uploaded (duplicate content of "${duplicateMatch.title}")`
      : `Uploaded ${doc.extension.toUpperCase()} (${doc.size} bytes)`,
  });

  const populated = await Document.findById(doc._id).populate('folder', 'name color').lean();

  return { document: populated, duplicateWarning: duplicateMatch || null };
};

const uploadDocuments = async (req, res, next) => {
  try {
    const files = req.files && req.files.length > 0 ? req.files : req.file ? [req.file] : [];
    if (files.length === 0) {
      return next(new AppError('Please attach at least one file to upload.', 400, 'NO_FILE'));
    }

    const { folderId, description, tags, title } = req.body || {};
    const uploaded = [];
    const duplicates = [];

    for (const file of files) {
      const result = await processSingleUpload({
        file,
        req,
        folderId,
        description,
        tags,
        title: files.length === 1 ? title : undefined,
      });
      uploaded.push(result.document);
      if (result.duplicateWarning) {
        duplicates.push({
          documentId: result.document._id,
          title: result.document.title,
          matchesDocument: result.duplicateWarning,
        });
      }
    }

    res.status(201).json({
      success: true,
      message:
        uploaded.length === 1
          ? 'Document uploaded successfully.'
          : `${uploaded.length} documents uploaded successfully.`,
      documents: uploaded,
      document: uploaded[0],
      duplicates,
    });
  } catch (err) {
    next(err);
  }
};

const listDocuments = async (req, res, next) => {
  try {
    const {
      search,
      type,
      category,
      folderId,
      favorite,
      trash,
      tag,
      sortBy = 'updatedAt',
      sortOrder = 'desc',
      page = 1,
      limit = 50,
    } = req.query;

    const filter = {
      owner: req.user._id,
      isDeleted: trash === 'true',
    };

    if (folderId === 'root' || folderId === 'null') {
      filter.folder = null;
    } else if (folderId && mongoose.Types.ObjectId.isValid(folderId)) {
      filter.folder = new mongoose.Types.ObjectId(folderId);
    }

    if (category && category !== 'all') {
      filter.category = category;
    }

    if (type && type !== 'all') {
      const normalizedExt = type.startsWith('.') ? type.toLowerCase() : `.${type.toLowerCase()}`;
      filter.extension = normalizedExt;
    }

    if (favorite === 'true') {
      filter.isFavorite = true;
    }

    if (tag) {
      filter.tags = String(tag).trim().toLowerCase();
    }

    if (search && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [
        { title: regex },
        { originalName: regex },
        { description: regex },
        { tags: regex },
        { extractedText: regex },
      ];
    }

    const allowedSort = {
      name: 'title',
      title: 'title',
      date: 'createdAt',
      createdAt: 'createdAt',
      updatedAt: 'lastModifiedAt',
      modified: 'lastModifiedAt',
      accessed: 'lastAccessedAt',
      size: 'size',
    };
    const sortField = allowedSort[sortBy] || 'lastModifiedAt';
    const order = sortOrder === 'asc' ? 1 : -1;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    const [documents, total] = await Promise.all([
      Document.find(filter)
        .sort({ [sortField]: order })
        .skip(skip)
        .limit(limitNum)
        .populate('folder', 'name color path')
        .populate('isDuplicateOf', 'title')
        .select('-extractedText')
        .lean(),
      Document.countDocuments(filter),
    ]);

    res.json({
      success: true,
      documents,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
};

const getDocumentById = async (req, res, next) => {
  try {
    const { document, accessLevel, isOwner } = await checkDocumentAccess({
      documentId: req.params.id,
      user: req.user,
      requiredLevel: 'read',
      includeDeleted: true,
    });

    // Update last accessed timestamp
    await Document.findByIdAndUpdate(document._id, { lastAccessedAt: new Date() });

    const populated = await Document.findById(document._id)
      .populate('owner', 'name email avatar')
      .populate('folder', 'name color path')
      .populate('isDuplicateOf', 'title originalName')
      .lean();

    const versionCount = await DocumentVersion.countDocuments({ document: document._id });

    res.json({
      success: true,
      document: {
        ...populated,
        accessLevel,
        isOwner,
        versionCount,
      },
    });
  } catch (err) {
    next(err);
  }
};

const downloadDocument = async (req, res, next) => {
  try {
    const { document } = await checkDocumentAccess({
      documentId: req.params.id,
      user: req.user,
      requiredLevel: 'read',
    });

    const buffer = await storageService.getFileBuffer({
      storageKey: document.storageKey,
      storageProvider: document.storageProvider,
      storageUrl: document.storageUrl,
    });

    await logActivity({
      req,
      action: 'DOCUMENT_DOWNLOADED',
      targetType: 'document',
      targetId: document._id,
      targetName: document.title,
      details: `Downloaded version ${document.currentVersion}`,
    });

    res.setHeader('Content-Type', document.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', safeContentDisposition('attachment', document.title));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Length', buffer.length);
    res.send(buffer);
  } catch (err) {
    next(err);
  }
};

const previewDocument = async (req, res, next) => {
  try {
    const { document } = await checkDocumentAccess({
      documentId: req.params.id,
      user: req.user,
      requiredLevel: 'read',
    });

    const buffer = await storageService.getFileBuffer({
      storageKey: document.storageKey,
      storageProvider: document.storageProvider,
      storageUrl: document.storageUrl,
    });

    await Document.findByIdAndUpdate(document._id, { lastAccessedAt: new Date() });

    await logActivity({
      req,
      action: 'DOCUMENT_PREVIEWED',
      targetType: 'document',
      targetId: document._id,
      targetName: document.title,
      details: 'Previewed document',
    });

    res.setHeader('Content-Type', document.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', safeContentDisposition('inline', document.title));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=60');
    res.setHeader('Content-Length', buffer.length);
    res.send(buffer);
  } catch (err) {
    next(err);
  }
};

const updateDocument = async (req, res, next) => {
  try {
    const { document } = await checkDocumentAccess({
      documentId: req.params.id,
      user: req.user,
      requiredLevel: 'edit',
    });

    const { title, description, tags, folderId, isFavorite } = req.body || {};
    let renamed = false;
    let moved = false;

    if (typeof title === 'string' && title.trim()) {
      const sanitized = sanitizeDisplayName(title);
      if (sanitized !== document.title) {
        renamed = true;
        document.title = sanitized;
      }
    }

    if (typeof description === 'string') {
      document.description = description.trim().slice(0, 2000);
    }

    if (tags !== undefined) {
      document.tags = parseTags(tags);
    }

    if (folderId !== undefined) {
      if (folderId === null || folderId === '' || folderId === 'root' || folderId === 'null') {
        if (document.folder !== null) moved = true;
        document.folder = null;
      } else {
        if (!mongoose.Types.ObjectId.isValid(folderId)) {
          return next(new AppError('Invalid folder ID.', 400, 'INVALID_FOLDER'));
        }
        const targetFolder = await Folder.findOne({
          _id: folderId,
          owner: req.user._id,
          isDeleted: false,
        });
        if (!targetFolder) {
          return next(new AppError('Target folder not found.', 404, 'FOLDER_NOT_FOUND'));
        }
        if (String(document.folder) !== String(targetFolder._id)) moved = true;
        document.folder = targetFolder._id;
      }
    }

    if (typeof isFavorite === 'boolean') {
      document.isFavorite = isFavorite;
    }

    document.lastModifiedAt = new Date();
    await document.save();

    await logActivity({
      req,
      action: renamed ? 'DOCUMENT_RENAMED' : moved ? 'DOCUMENT_MOVED' : 'DOCUMENT_UPDATED',
      targetType: 'document',
      targetId: document._id,
      targetName: document.title,
      details: renamed
        ? `Renamed to "${document.title}"`
        : moved
          ? 'Moved to another folder'
          : 'Updated metadata',
    });

    const populated = await Document.findById(document._id)
      .populate('folder', 'name color path')
      .select('-extractedText')
      .lean();

    res.json({
      success: true,
      message: 'Document updated successfully.',
      document: populated,
    });
  } catch (err) {
    next(err);
  }
};

const toggleFavorite = async (req, res, next) => {
  try {
    const { document } = await checkDocumentAccess({
      documentId: req.params.id,
      user: req.user,
      requiredLevel: 'owner',
    });

    document.isFavorite = !document.isFavorite;
    await document.save();

    await logActivity({
      req,
      action: document.isFavorite ? 'DOCUMENT_FAVORITED' : 'DOCUMENT_UNFAVORITED',
      targetType: 'document',
      targetId: document._id,
      targetName: document.title,
      details: document.isFavorite ? 'Added to favorites' : 'Removed from favorites',
    });

    res.json({
      success: true,
      isFavorite: document.isFavorite,
      message: document.isFavorite ? 'Added to favorites.' : 'Removed from favorites.',
    });
  } catch (err) {
    next(err);
  }
};

const softDeleteDocument = async (req, res, next) => {
  try {
    const { document } = await checkDocumentAccess({
      documentId: req.params.id,
      user: req.user,
      requiredLevel: 'owner',
    });

    document.isDeleted = true;
    document.deletedAt = new Date();
    document.isFavorite = false;
    await document.save();

    await logActivity({
      req,
      action: 'DOCUMENT_DELETED',
      targetType: 'document',
      targetId: document._id,
      targetName: document.title,
      details: 'Moved to trash',
    });

    res.json({ success: true, message: 'Document moved to trash.' });
  } catch (err) {
    next(err);
  }
};

const restoreDocument = async (req, res, next) => {
  try {
    const { document } = await checkDocumentAccess({
      documentId: req.params.id,
      user: req.user,
      requiredLevel: 'owner',
      includeDeleted: true,
    });

    document.isDeleted = false;
    document.deletedAt = null;
    if (document.folder) {
      const folderExists = await Folder.exists({ _id: document.folder, isDeleted: false });
      if (!folderExists) document.folder = null;
    }
    await document.save();

    await logActivity({
      req,
      action: 'DOCUMENT_RESTORED',
      targetType: 'document',
      targetId: document._id,
      targetName: document.title,
      details: 'Restored from trash',
    });

    res.json({ success: true, message: 'Document restored successfully.', document });
  } catch (err) {
    next(err);
  }
};

const permanentDeleteDocument = async (req, res, next) => {
  try {
    const { document } = await checkDocumentAccess({
      documentId: req.params.id,
      user: req.user,
      requiredLevel: 'owner',
      includeDeleted: true,
    });

    // Delete all stored version files
    const versions = await DocumentVersion.find({ document: document._id }).lean();
    const keysDeleted = new Set();
    for (const v of versions) {
      if (!keysDeleted.has(v.storageKey)) {
        keysDeleted.add(v.storageKey);
        await storageService.deleteFile({
          storageKey: v.storageKey,
          storageProvider: v.storageProvider,
        });
      }
    }
    if (!keysDeleted.has(document.storageKey)) {
      await storageService.deleteFile({
        storageKey: document.storageKey,
        storageProvider: document.storageProvider,
      });
    }

    const docTitle = document.title;
    const docId = document._id;
    const ownerId = document.owner;

    await Promise.all([
      DocumentVersion.deleteMany({ document: docId }),
      SharedDocument.deleteMany({ document: docId }),
      Document.deleteOne({ _id: docId }),
    ]);

    await syncUserStorage(ownerId);

    await logActivity({
      req,
      action: 'DOCUMENT_PERMANENTLY_DELETED',
      targetType: 'document',
      targetId: docId,
      targetName: docTitle,
      details: 'Permanently deleted with all versions',
    });

    res.json({ success: true, message: 'Document permanently deleted.' });
  } catch (err) {
    next(err);
  }
};

const emptyTrash = async (req, res, next) => {
  try {
    const trashedDocs = await Document.find({ owner: req.user._id, isDeleted: true });
    let count = 0;

    for (const doc of trashedDocs) {
      const versions = await DocumentVersion.find({ document: doc._id }).lean();
      for (const v of versions) {
        await storageService.deleteFile({
          storageKey: v.storageKey,
          storageProvider: v.storageProvider,
        });
      }
      await storageService.deleteFile({
        storageKey: doc.storageKey,
        storageProvider: doc.storageProvider,
      });
      await DocumentVersion.deleteMany({ document: doc._id });
      await SharedDocument.deleteMany({ document: doc._id });
      await Document.deleteOne({ _id: doc._id });
      count++;
    }

    await syncUserStorage(req.user._id);

    res.json({
      success: true,
      message: count > 0 ? `Permanently deleted ${count} document(s).` : 'Trash is already empty.',
      deletedCount: count,
    });
  } catch (err) {
    next(err);
  }
};

const findDuplicates = async (req, res, next) => {
  try {
    const groups = await Document.aggregate([
      { $match: { owner: req.user._id, isDeleted: false } },
      {
        $group: {
          _id: '$sha256Hash',
          count: { $sum: 1 },
          totalSize: { $sum: '$size' },
          docs: {
            $push: {
              _id: '$_id',
              title: '$title',
              originalName: '$originalName',
              size: '$size',
              extension: '$extension',
              category: '$category',
              createdAt: '$createdAt',
              folder: '$folder',
            },
          },
        },
      },
      { $match: { count: { $gt: 1 } } },
      { $sort: { count: -1 } },
    ]);

    res.json({
      success: true,
      duplicateGroups: groups.map((g) => ({
        hash: g._id,
        count: g.count,
        wastedBytes: g.totalSize - (g.docs[0]?.size || 0),
        documents: g.docs,
      })),
    });
  } catch (err) {
    next(err);
  }
};

// ---------------- Version History ----------------

const listVersions = async (req, res, next) => {
  try {
    const { document } = await checkDocumentAccess({
      documentId: req.params.id,
      user: req.user,
      requiredLevel: 'read',
    });

    const versions = await DocumentVersion.find({ document: document._id })
      .sort({ versionNumber: -1 })
      .populate('uploadedBy', 'name email')
      .select('-extractedText')
      .lean();

    res.json({
      success: true,
      currentVersion: document.currentVersion,
      versions,
    });
  } catch (err) {
    next(err);
  }
};

const uploadNewVersion = async (req, res, next) => {
  try {
    const { document } = await checkDocumentAccess({
      documentId: req.params.id,
      user: req.user,
      requiredLevel: 'edit',
    });

    const file = req.file;
    if (!file) {
      return next(new AppError('Please attach a file for the new version.', 400, 'NO_FILE'));
    }

    const extension = getExtension(file.originalname);
    const mimeType = normalizeMimeType(file.originalname, file.mimetype);
    const sha256Hash = computeSha256(file.buffer);
    const storageKey = generateStorageKey(file.originalname);

    const stored = await storageService.uploadFile({
      buffer: file.buffer,
      storageKey,
      mimeType,
    });

    const extraction = await extractTextFromBuffer({
      buffer: file.buffer,
      extension,
      originalName: file.originalname,
    });
    const { chunks, embeddingProvider } = await buildDocumentChunks(extraction.text);

    const nextVersionNumber = document.currentVersion + 1;

    const version = await DocumentVersion.create({
      document: document._id,
      versionNumber: nextVersionNumber,
      originalName: sanitizeDisplayName(file.originalname),
      storageKey: stored.storageKey,
      storageProvider: stored.provider,
      storageUrl: stored.storageUrl,
      mimeType,
      size: file.size,
      sha256Hash,
      uploadedBy: req.user._id,
      changeNote: String(req.body?.changeNote || `Uploaded version ${nextVersionNumber}`).slice(
        0,
        500
      ),
      extractedText: extraction.text.slice(0, 150000),
    });

    document.currentVersion = nextVersionNumber;
    document.storageKey = stored.storageKey;
    document.storageProvider = stored.provider;
    document.storageUrl = stored.storageUrl;
    document.mimeType = mimeType;
    document.extension = extension;
    document.category = getFileCategory(extension);
    document.size = file.size;
    document.sha256Hash = sha256Hash;
    document.extractedText = extraction.text.slice(0, 150000);
    document.textExtractedAt = extraction.text ? new Date() : null;
    document.ocrUsed = extraction.ocrUsed;
    document.ocrStatus = extraction.ocrStatus;
    document.extractionNote = extraction.note;
    document.chunks = chunks;
    document.embeddingProvider = embeddingProvider;
    document.lastModifiedAt = new Date();
    // Invalidate old summary so user regenerates against the new version
    document.summary = {};
    await document.save();

    await syncUserStorage(document.owner);

    await logActivity({
      req,
      action: 'VERSION_UPLOADED',
      targetType: 'document',
      targetId: document._id,
      targetName: document.title,
      details: `Uploaded version v${nextVersionNumber}`,
    });

    res.status(201).json({
      success: true,
      message: `Version ${nextVersionNumber} uploaded successfully.`,
      version,
      currentVersion: nextVersionNumber,
    });
  } catch (err) {
    next(err);
  }
};

const downloadVersion = async (req, res, next) => {
  try {
    const { document } = await checkDocumentAccess({
      documentId: req.params.id,
      user: req.user,
      requiredLevel: 'read',
    });

    const version = await DocumentVersion.findOne({
      _id: req.params.versionId,
      document: document._id,
    });
    if (!version) {
      return next(new AppError('Version not found.', 404, 'VERSION_NOT_FOUND'));
    }

    const buffer = await storageService.getFileBuffer({
      storageKey: version.storageKey,
      storageProvider: version.storageProvider,
      storageUrl: version.storageUrl,
    });

    res.setHeader('Content-Type', version.mimeType || 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      safeContentDisposition('attachment', `v${version.versionNumber}-${document.title}`)
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Length', buffer.length);
    res.send(buffer);
  } catch (err) {
    next(err);
  }
};

const restoreVersion = async (req, res, next) => {
  try {
    const { document } = await checkDocumentAccess({
      documentId: req.params.id,
      user: req.user,
      requiredLevel: 'edit',
    });

    const version = await DocumentVersion.findOne({
      _id: req.params.versionId,
      document: document._id,
    });
    if (!version) {
      return next(new AppError('Version not found.', 404, 'VERSION_NOT_FOUND'));
    }

    const newVersionNumber = document.currentVersion + 1;

    await DocumentVersion.create({
      document: document._id,
      versionNumber: newVersionNumber,
      originalName: version.originalName,
      storageKey: version.storageKey,
      storageProvider: version.storageProvider,
      storageUrl: version.storageUrl,
      mimeType: version.mimeType,
      size: version.size,
      sha256Hash: version.sha256Hash,
      uploadedBy: req.user._id,
      changeNote: `Restored from version v${version.versionNumber}`,
      extractedText: version.extractedText,
    });

    const { chunks, embeddingProvider } = await buildDocumentChunks(version.extractedText || '');

    document.currentVersion = newVersionNumber;
    document.storageKey = version.storageKey;
    document.storageProvider = version.storageProvider;
    document.storageUrl = version.storageUrl;
    document.mimeType = version.mimeType;
    document.size = version.size;
    document.sha256Hash = version.sha256Hash;
    document.extractedText = version.extractedText || '';
    document.chunks = chunks;
    document.embeddingProvider = embeddingProvider;
    document.lastModifiedAt = new Date();
    document.summary = {};
    await document.save();

    await logActivity({
      req,
      action: 'VERSION_RESTORED',
      targetType: 'document',
      targetId: document._id,
      targetName: document.title,
      details: `Restored v${version.versionNumber} as v${newVersionNumber}`,
    });

    res.json({
      success: true,
      message: `Version v${version.versionNumber} restored as v${newVersionNumber}.`,
      currentVersion: newVersionNumber,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  uploadDocuments,
  listDocuments,
  getDocumentById,
  downloadDocument,
  previewDocument,
  updateDocument,
  toggleFavorite,
  softDeleteDocument,
  restoreDocument,
  permanentDeleteDocument,
  emptyTrash,
  findDuplicates,
  listVersions,
  uploadNewVersion,
  downloadVersion,
  restoreVersion,
};
