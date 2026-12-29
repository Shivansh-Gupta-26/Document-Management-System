const multer = require('multer');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { isAllowedFile, ALLOWED_EXTENSIONS } = require('../utils/fileUtils');

// Use memory storage so we can compute SHA-256 hash, inspect buffer for extraction/OCR,
// and upload cleanly to local disk, S3, or Cloudinary via storageService.
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  if (!isAllowedFile(file.originalname, file.mimetype)) {
    const allowed = Array.from(ALLOWED_EXTENSIONS).join(', ');
    return cb(
      new AppError(
        `Unsupported file type for "${file.originalname}". Allowed formats: ${allowed}`,
        400,
        'INVALID_FILE_TYPE'
      ),
      false
    );
  }
  cb(null, true);
};

const maxFileSizeBytes = env.maxFileSizeMb * 1024 * 1024;

const uploadSingle = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: maxFileSizeBytes,
    files: 1,
  },
}).single('file');

const uploadMultiple = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: maxFileSizeBytes,
    files: 10,
  },
}).array('files', 10);

// Wrapper that handles multer errors cleanly
const handleUpload = (multerFn) => (req, res, next) => {
  multerFn(req, res, (err) => {
    if (!err) return next();
    if (err instanceof AppError) return next(err);
    if (err.code === 'LIMIT_FILE_SIZE') {
      return next(
        new AppError(
          `File exceeds the maximum allowed size of ${env.maxFileSizeMb} MB.`,
          413,
          'FILE_TOO_LARGE'
        )
      );
    }
    if (err.code === 'LIMIT_FILE_COUNT') {
      return next(
        new AppError('You can upload up to 10 files at once.', 400, 'TOO_MANY_FILES')
      );
    }
    return next(new AppError(err.message || 'File upload failed.', 400, 'UPLOAD_ERROR'));
  });
};

module.exports = {
  uploadSingle: handleUpload(uploadSingle),
  uploadMultiple: handleUpload(uploadMultiple),
};
