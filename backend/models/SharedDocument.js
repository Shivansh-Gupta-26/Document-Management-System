const mongoose = require('mongoose');

const sharedDocumentSchema = new mongoose.Schema(
  {
    document: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
      index: true,
    },
    sharedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sharedWith: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    permission: {
      type: String,
      enum: ['read', 'edit'],
      default: 'read',
    },
    isLinkShare: {
      type: Boolean,
      default: false,
      index: true,
    },
    shareToken: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    revokedAt: {
      type: Date,
      default: null,
      index: true,
    },
    accessCount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

sharedDocumentSchema.index({ document: 1, sharedWith: 1, revokedAt: 1 });

sharedDocumentSchema.methods.isActive = function () {
  if (this.revokedAt) return false;
  if (this.expiresAt && new Date(this.expiresAt) <= new Date()) return false;
  return true;
};

module.exports = mongoose.model('SharedDocument', sharedDocumentSchema);
