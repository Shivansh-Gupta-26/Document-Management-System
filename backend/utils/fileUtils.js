const crypto = require('crypto');
const path = require('path');

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.docx',
  '.doc',
  '.txt',
  '.xlsx',
  '.csv',
  '.png',
  '.jpg',
  '.jpeg',
]);

const EXTENSION_TO_CATEGORY = {
  '.pdf': 'pdf',
  '.docx': 'document',
  '.doc': 'document',
  '.txt': 'text',
  '.xlsx': 'spreadsheet',
  '.csv': 'spreadsheet',
  '.png': 'image',
  '.jpg': 'image',
  '.jpeg': 'image',
};

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'text/plain',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'text/csv',
  'application/csv',
  'image/png',
  'image/jpeg',
  'image/jpg',
  // Some browsers/clients upload recognized extensions as octet-stream
  'application/octet-stream',
]);

const EXTENSION_DEFAULT_MIME = {
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.doc': 'application/msword',
  '.txt': 'text/plain',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.csv': 'text/csv',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

const getExtension = (filename = '') => path.extname(filename).toLowerCase();

const isAllowedFile = (originalname = '', mimetype = '') => {
  const ext = getExtension(originalname);
  if (!ALLOWED_EXTENSIONS.has(ext)) return false;
  if (mimetype && !ALLOWED_MIME_TYPES.has(mimetype.toLowerCase())) {
    return false;
  }
  return true;
};

const normalizeMimeType = (originalname = '', mimetype = '') => {
  const ext = getExtension(originalname);
  const lower = (mimetype || '').toLowerCase();
  if (!lower || lower === 'application/octet-stream') {
    return EXTENSION_DEFAULT_MIME[ext] || 'application/octet-stream';
  }
  if (ext === '.csv' && lower === 'text/plain') return 'text/csv';
  if (lower === 'image/jpg') return 'image/jpeg';
  return lower;
};

const getFileCategory = (extOrName = '') => {
  const ext = extOrName.startsWith('.')
    ? extOrName.toLowerCase()
    : getExtension(extOrName);
  return EXTENSION_TO_CATEGORY[ext] || 'other';
};

const generateStorageKey = (originalname = '') => {
  const ext = getExtension(originalname);
  const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '';
  return `${Date.now()}-${crypto.randomUUID()}${safeExt}`;
};

const sanitizeDisplayName = (name = 'untitled') => {
  return String(name)
    .replace(/[\r\n\t\0]/g, ' ')
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200) || 'untitled';
};

const computeSha256 = (buffer) => {
  return crypto.createHash('sha256').update(buffer).digest('hex');
};

const formatBytes = (bytes = 0) => {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 2)} ${units[i]}`;
};

const safeContentDisposition = (type, filename) => {
  const cleaned = sanitizeDisplayName(filename).replace(/["']/g, '');
  const encoded = encodeURIComponent(cleaned);
  return `${type}; filename="${cleaned}"; filename*=UTF-8''${encoded}`;
};

module.exports = {
  ALLOWED_EXTENSIONS,
  EXTENSION_DEFAULT_MIME,
  getExtension,
  isAllowedFile,
  normalizeMimeType,
  getFileCategory,
  generateStorageKey,
  sanitizeDisplayName,
  computeSha256,
  formatBytes,
  safeContentDisposition,
};
