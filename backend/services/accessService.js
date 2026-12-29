const mongoose = require('mongoose');
const Document = require('../models/Document');
const SharedDocument = require('../models/SharedDocument');
const AppError = require('../utils/AppError');

/**
 * Determine a user's access level for a document.
 * Returns { document, role: 'owner'|'admin'|'edit'|'read', share }
 */
const checkDocumentAccess = async ({
  documentId,
  user,
  requiredLevel = 'read', // 'read' | 'edit' | 'owner'
  includeDeleted = false,
  selectChunks = false,
}) => {
  if (!mongoose.Types.ObjectId.isValid(documentId)) {
    throw new AppError('Invalid document ID.', 400, 'INVALID_ID');
  }

  let query = Document.findById(documentId);
  if (selectChunks) {
    query = query.select('+chunks');
  }
  const doc = await query;

  if (!doc) {
    throw new AppError('Document not found.', 404, 'DOCUMENT_NOT_FOUND');
  }

  if (doc.isDeleted && !includeDeleted) {
    throw new AppError('Document is in trash. Restore it to access.', 404, 'DOCUMENT_TRASHED');
  }

  const userIdStr = user._id.toString();
  const isOwner = doc.owner.toString() === userIdStr;
  const isAdmin = user.role === 'admin';

  if (isOwner) {
    return { document: doc, accessLevel: 'owner', isOwner: true, share: null };
  }

  if (requiredLevel === 'owner' && !isAdmin) {
    throw new AppError('Only the document owner can perform this action.', 403, 'FORBIDDEN');
  }

  if (isAdmin && !doc.isDeleted) {
    return { document: doc, accessLevel: 'admin', isOwner: false, share: null };
  }

  // Deleted documents are strictly owner-only
  if (doc.isDeleted) {
    throw new AppError('Access denied to this document.', 403, 'FORBIDDEN');
  }

  // Check active direct share
  const share = await SharedDocument.findOne({
    document: doc._id,
    sharedWith: user._id,
    isLinkShare: false,
    revokedAt: null,
    $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
  });

  if (!share) {
    throw new AppError('You do not have permission to access this document.', 403, 'FORBIDDEN');
  }

  if (requiredLevel === 'edit' && share.permission !== 'edit') {
    throw new AppError('You have read-only access to this document.', 403, 'READ_ONLY');
  }

  if (requiredLevel === 'owner') {
    throw new AppError('Only the document owner can perform this action.', 403, 'FORBIDDEN');
  }

  return {
    document: doc,
    accessLevel: share.permission,
    isOwner: false,
    share,
  };
};

/**
 * Get IDs of all non-deleted documents a user can access (owned + actively shared with them).
 */
const getAccessibleDocumentIds = async (userId) => {
  const [owned, shares] = await Promise.all([
    Document.find({ owner: userId, isDeleted: false }).select('_id').lean(),
    SharedDocument.find({
      sharedWith: userId,
      isLinkShare: false,
      revokedAt: null,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
    })
      .select('document')
      .lean(),
  ]);

  const idSet = new Set();
  owned.forEach((d) => idSet.add(d._id.toString()));
  shares.forEach((s) => idSet.add(s.document.toString()));
  return Array.from(idSet).map((id) => new mongoose.Types.ObjectId(id));
};

module.exports = { checkDocumentAccess, getAccessibleDocumentIds };
