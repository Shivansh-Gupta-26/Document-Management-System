const mongoose = require('mongoose');

const chunkSchema = new mongoose.Schema(
  {
    index: { type: Number, required: true },
    text: { type: String, required: true },
    embedding: { type: [Number], default: [] },
  },
  { _id: false }
);

const summarySchema = new mongoose.Schema(
  {
    short: { type: String, default: '' },
    medium: { type: String, default: '' },
    detailed: { type: String, default: '' },
    keyPoints: { type: [String], default: [] },
    keywords: { type: [String], default: [] },
    provider: { type: String, default: '' },
    generatedAt: { type: Date, default: null },
  },
  { _id: false }
);

const documentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Document title is required'],
      trim: true,
      maxlength: [200, 'Title must be under 200 characters'],
    },
    originalName: {
      type: String,
      required: true,
      trim: true,
    },
    storageKey: {
      type: String,
      required: true,
    },
    storageProvider: {
      type: String,
      enum: ['local', 's3', 'cloudinary'],
      default: 'local',
    },
    storageUrl: {
      type: String,
      default: '',
    },
    mimeType: {
      type: String,
      required: true,
    },
    extension: {
      type: String,
      required: true,
      lowercase: true,
      index: true,
    },
    category: {
      type: String,
      enum: ['pdf', 'document', 'text', 'spreadsheet', 'image', 'other'],
      default: 'other',
      index: true,
    },
    size: {
      type: Number,
      required: true,
      min: 0,
    },
    sha256Hash: {
      type: String,
      required: true,
      index: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    folder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Folder',
      default: null,
      index: true,
    },
    description: {
      type: String,
      default: '',
      maxlength: 2000,
    },
    tags: {
      type: [String],
      default: [],
      index: true,
    },
    isFavorite: {
      type: Boolean,
      default: false,
      index: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    currentVersion: {
      type: Number,
      default: 1,
    },
    extractedText: {
      type: String,
      default: '',
    },
    textExtractedAt: {
      type: Date,
      default: null,
    },
    ocrUsed: {
      type: Boolean,
      default: false,
    },
    ocrStatus: {
      type: String,
      enum: ['none', 'pending', 'completed', 'skipped', 'failed'],
      default: 'none',
    },
    extractionNote: {
      type: String,
      default: '',
    },
    summary: {
      type: summarySchema,
      default: () => ({}),
    },
    chunks: {
      type: [chunkSchema],
      default: [],
      select: false,
    },
    embeddingProvider: {
      type: String,
      default: '',
    },
    lastAccessedAt: {
      type: Date,
      default: Date.now,
    },
    lastModifiedAt: {
      type: Date,
      default: Date.now,
    },
    isDuplicateOf: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

documentSchema.index({ owner: 1, isDeleted: 1, updatedAt: -1 });
documentSchema.index({ owner: 1, sha256Hash: 1, isDeleted: 1 });
documentSchema.index({ title: 'text', description: 'text', tags: 'text', extractedText: 'text' });

module.exports = mongoose.model('Document', documentSchema);
