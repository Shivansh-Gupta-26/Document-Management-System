const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    action: {
      type: String,
      required: true,
      enum: [
        'USER_REGISTERED',
        'USER_LOGIN',
        'USER_LOGOUT',
        'PROFILE_UPDATED',
        'PASSWORD_CHANGED',
        'DOCUMENT_UPLOADED',
        'DOCUMENT_DOWNLOADED',
        'DOCUMENT_PREVIEWED',
        'DOCUMENT_RENAMED',
        'DOCUMENT_UPDATED',
        'DOCUMENT_MOVED',
        'DOCUMENT_FAVORITED',
        'DOCUMENT_UNFAVORITED',
        'DOCUMENT_DELETED',
        'DOCUMENT_RESTORED',
        'DOCUMENT_PERMANENTLY_DELETED',
        'DOCUMENT_SHARED',
        'DOCUMENT_SHARE_UPDATED',
        'DOCUMENT_SHARE_REVOKED',
        'SHARE_LINK_CREATED',
        'SHARE_LINK_ACCESSED',
        'VERSION_UPLOADED',
        'VERSION_RESTORED',
        'FOLDER_CREATED',
        'FOLDER_RENAMED',
        'FOLDER_DELETED',
        'AI_SUMMARIZED',
        'AI_CHAT_QUERY',
        'AI_OCR_RUN',
      ],
      index: true,
    },
    targetType: {
      type: String,
      enum: ['document', 'folder', 'share', 'user', 'ai'],
      default: 'document',
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    targetName: {
      type: String,
      default: '',
      maxlength: 200,
    },
    details: {
      type: String,
      default: '',
      maxlength: 500,
    },
    ipAddress: {
      type: String,
      default: '',
    },
    userAgent: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

activityLogSchema.index({ user: 1, createdAt: -1 });
activityLogSchema.index({ action: 1, createdAt: -1 });

module.exports = mongoose.model('ActivityLog', activityLogSchema);
