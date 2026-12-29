const crypto = require('crypto');
const mongoose = require('mongoose');
const SharedDocument = require('../models/SharedDocument');
const Document = require('../models/Document');
const User = require('../models/User');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { checkDocumentAccess } = require('../services/accessService');
const { logActivity } = require('../services/activityService');
const storageService = require('../services/storageService');
const { safeContentDisposition } = require('../utils/fileUtils');

const shareWithUser = async (req, res, next) => {
  try {
    const { documentId, email, userId, permission = 'read', expiresInHours } = req.body || {};

    const { document } = await checkDocumentAccess({
      documentId,
      user: req.user,
      requiredLevel: 'owner',
    });

    if (!['read', 'edit'].includes(permission)) {
      return next(new AppError('Permission must be "read" or "edit".', 400, 'VALIDATION_ERROR'));
    }

    let recipient = null;
    if (userId && mongoose.Types.ObjectId.isValid(userId)) {
      recipient = await User.findById(userId);
    } else if (email) {
      recipient = await User.findOne({ email: String(email).trim().toLowerCase() });
    }

    if (!recipient) {
      return next(
        new AppError('No registered DocuVault user found with that email.', 404, 'USER_NOT_FOUND')
      );
    }

    if (recipient._id.toString() === req.user._id.toString()) {
      return next(new AppError('You already own this document.', 400, 'SELF_SHARE'));
    }

    let expiresAt = null;
    if (expiresInHours !== undefined && expiresInHours !== null && expiresInHours !== '') {
      const parsedHours = Number(expiresInHours);
      if (!Number.isFinite(parsedHours) || parsedHours <= 0 || parsedHours > 24 * 365) {
        return next(
          new AppError('expiresInHours must be a number between 1 and 8760.', 400, 'VALIDATION_ERROR')
        );
      }
      expiresAt = new Date(Date.now() + parsedHours * 3600 * 1000);
    }

    let share = await SharedDocument.findOne({
      document: document._id,
      sharedWith: recipient._id,
      isLinkShare: false,
      revokedAt: null,
    });

    if (share) {
      share.permission = permission;
      share.expiresAt = expiresAt;
      await share.save();
    } else {
      share = await SharedDocument.create({
        document: document._id,
        sharedBy: req.user._id,
        sharedWith: recipient._id,
        permission,
        isLinkShare: false,
        expiresAt,
      });
    }

    await logActivity({
      req,
      action: 'DOCUMENT_SHARED',
      targetType: 'share',
      targetId: document._id,
      targetName: document.title,
      details: `Shared with ${recipient.email} (${permission})`,
    });

    const populated = await SharedDocument.findById(share._id)
      .populate('sharedWith', 'name email avatar')
      .populate('document', 'title extension size category');

    res.status(201).json({
      success: true,
      message: `Shared "${document.title}" with ${recipient.email}.`,
      share: populated,
    });
  } catch (err) {
    next(err);
  }
};

const createShareLink = async (req, res, next) => {
  try {
    const { documentId, permission = 'read', expiresInHours = 24 } = req.body || {};

    const { document } = await checkDocumentAccess({
      documentId,
      user: req.user,
      requiredLevel: 'owner',
    });

    const hours = Math.min(24 * 30, Math.max(1, Number(expiresInHours) || 24));
    const expiresAt = new Date(Date.now() + hours * 3600 * 1000);
    const shareToken = crypto.randomBytes(24).toString('hex');

    const share = await SharedDocument.create({
      document: document._id,
      sharedBy: req.user._id,
      sharedWith: null,
      permission: permission === 'edit' ? 'edit' : 'read',
      isLinkShare: true,
      shareToken,
      expiresAt,
    });

    const shareUrl = `${env.clientUrl}/share/${shareToken}`;

    await logActivity({
      req,
      action: 'SHARE_LINK_CREATED',
      targetType: 'share',
      targetId: document._id,
      targetName: document.title,
      details: `Created share link expiring in ${hours}h`,
    });

    res.status(201).json({
      success: true,
      message: 'Share link created successfully.',
      share: {
        ...share.toObject(),
        shareUrl,
      },
    });
  } catch (err) {
    next(err);
  }
};

const getDocumentShares = async (req, res, next) => {
  try {
    const { document } = await checkDocumentAccess({
      documentId: req.params.documentId,
      user: req.user,
      requiredLevel: 'owner',
    });

    const shares = await SharedDocument.find({
      document: document._id,
      revokedAt: null,
    })
      .populate('sharedWith', 'name email avatar')
      .sort({ createdAt: -1 })
      .lean();

    const formatted = shares.map((s) => ({
      ...s,
      isExpired: Boolean(s.expiresAt && new Date(s.expiresAt) <= new Date()),
      shareUrl: s.isLinkShare && s.shareToken ? `${env.clientUrl}/share/${s.shareToken}` : null,
    }));

    res.json({ success: true, shares: formatted });
  } catch (err) {
    next(err);
  }
};

const listSharedWithMe = async (req, res, next) => {
  try {
    const shares = await SharedDocument.find({
      sharedWith: req.user._id,
      isLinkShare: false,
      revokedAt: null,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
    })
      .populate({
        path: 'document',
        match: { isDeleted: false },
        select: '-extractedText',
        populate: { path: 'owner', select: 'name email' },
      })
      .populate('sharedBy', 'name email')
      .sort({ updatedAt: -1 })
      .lean();

    const active = shares.filter((s) => Boolean(s.document));

    res.json({
      success: true,
      shares: active,
    });
  } catch (err) {
    next(err);
  }
};

const listSharedByMe = async (req, res, next) => {
  try {
    const shares = await SharedDocument.find({
      sharedBy: req.user._id,
      revokedAt: null,
    })
      .populate({
        path: 'document',
        match: { isDeleted: false },
        select: 'title extension category size currentVersion lastModifiedAt',
      })
      .populate('sharedWith', 'name email')
      .sort({ createdAt: -1 })
      .lean();

    const active = shares
      .filter((s) => Boolean(s.document))
      .map((s) => ({
        ...s,
        isExpired: Boolean(s.expiresAt && new Date(s.expiresAt) <= new Date()),
        shareUrl: s.isLinkShare && s.shareToken ? `${env.clientUrl}/share/${s.shareToken}` : null,
      }));

    res.json({ success: true, shares: active });
  } catch (err) {
    next(err);
  }
};

const updateSharePermission = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.shareId)) {
      return next(new AppError('Invalid share ID.', 400, 'INVALID_ID'));
    }

    const share = await SharedDocument.findById(req.params.shareId).populate('document', 'title owner');
    if (!share || share.revokedAt) {
      return next(new AppError('Share record not found.', 404, 'SHARE_NOT_FOUND'));
    }

    if (
      share.sharedBy.toString() !== req.user._id.toString() &&
      req.user.role !== 'admin'
    ) {
      return next(new AppError('Not authorized to modify this share.', 403, 'FORBIDDEN'));
    }

    const { permission } = req.body || {};
    if (!['read', 'edit'].includes(permission)) {
      return next(new AppError('Permission must be "read" or "edit".', 400, 'VALIDATION_ERROR'));
    }

    share.permission = permission;
    await share.save();

    await logActivity({
      req,
      action: 'DOCUMENT_SHARE_UPDATED',
      targetType: 'share',
      targetId: share.document?._id,
      targetName: share.document?.title || '',
      details: `Updated share permission to ${permission}`,
    });

    res.json({ success: true, message: 'Share permission updated.', share });
  } catch (err) {
    next(err);
  }
};

const revokeShare = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.shareId)) {
      return next(new AppError('Invalid share ID.', 400, 'INVALID_ID'));
    }

    const share = await SharedDocument.findById(req.params.shareId).populate('document', 'title');
    if (!share || share.revokedAt) {
      return next(new AppError('Share record not found.', 404, 'SHARE_NOT_FOUND'));
    }

    if (
      share.sharedBy.toString() !== req.user._id.toString() &&
      req.user.role !== 'admin'
    ) {
      return next(new AppError('Not authorized to revoke this share.', 403, 'FORBIDDEN'));
    }

    share.revokedAt = new Date();
    await share.save();

    await logActivity({
      req,
      action: 'DOCUMENT_SHARE_REVOKED',
      targetType: 'share',
      targetId: share.document?._id,
      targetName: share.document?.title || '',
      details: share.isLinkShare ? 'Revoked share link' : 'Revoked user access',
    });

    res.json({ success: true, message: 'Access revoked successfully.' });
  } catch (err) {
    next(err);
  }
};

// ---------------- Public Link Access ----------------

const getShareLinkInfo = async (req, res, next) => {
  try {
    const token = String(req.params.token || '').trim();
    if (!/^[a-f0-9]{16,128}$/i.test(token)) {
      return next(new AppError('This share link is invalid or has been revoked.', 404, 'LINK_INVALID'));
    }

    const share = await SharedDocument.findOne({
      shareToken: token,
      isLinkShare: true,
    })
      .populate({
        path: 'document',
        select: 'title originalName mimeType extension category size currentVersion isDeleted description tags summary createdAt lastModifiedAt',
      })
      .populate('sharedBy', 'name');

    if (!share || share.revokedAt) {
      return next(new AppError('This share link is invalid or has been revoked.', 404, 'LINK_INVALID'));
    }

    if (share.expiresAt && new Date(share.expiresAt) <= new Date()) {
      return next(new AppError('This share link has expired.', 410, 'LINK_EXPIRED'));
    }

    if (!share.document || share.document.isDeleted) {
      return next(new AppError('The shared document is no longer available.', 404, 'DOCUMENT_NOT_FOUND'));
    }

    share.accessCount += 1;
    await share.save();

    res.json({
      success: true,
      share: {
        permission: share.permission,
        expiresAt: share.expiresAt,
        sharedBy: share.sharedBy?.name || 'DocuVault User',
        accessCount: share.accessCount,
      },
      document: share.document,
    });
  } catch (err) {
    next(err);
  }
};

const downloadShareLinkFile = async (req, res, next) => {
  try {
    const token = String(req.params.token || '').trim();
    if (!/^[a-f0-9]{16,128}$/i.test(token)) {
      return next(new AppError('Share link is invalid or revoked.', 404, 'LINK_INVALID'));
    }

    const share = await SharedDocument.findOne({
      shareToken: token,
      isLinkShare: true,
    });

    if (!share || share.revokedAt) {
      return next(new AppError('Share link is invalid or revoked.', 404, 'LINK_INVALID'));
    }
    if (share.expiresAt && new Date(share.expiresAt) <= new Date()) {
      return next(new AppError('Share link has expired.', 410, 'LINK_EXPIRED'));
    }

    const doc = await Document.findOne({ _id: share.document, isDeleted: false });
    if (!doc) {
      return next(new AppError('Document not found.', 404, 'DOCUMENT_NOT_FOUND'));
    }

    const buffer = await storageService.getFileBuffer({
      storageKey: doc.storageKey,
      storageProvider: doc.storageProvider,
      storageUrl: doc.storageUrl,
    });

    const disposition = req.query.inline === 'true' ? 'inline' : 'attachment';
    res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', safeContentDisposition(disposition, doc.title));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Length', buffer.length);
    res.send(buffer);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  shareWithUser,
  createShareLink,
  getDocumentShares,
  listSharedWithMe,
  listSharedByMe,
  updateSharePermission,
  revokeShare,
  getShareLinkInfo,
  downloadShareLinkFile,
};
