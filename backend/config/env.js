const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const parseCsv = (val, fallback = []) => {
  if (!val) return fallback;
  return val
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
};

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test',
  port: parseInt(process.env.PORT, 10) || 5000,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  corsOrigins: parseCsv(process.env.CORS_ORIGINS, [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ]),
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/docuvault',
  jwtSecret:
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV === 'production'
      ? ''
      : 'docuvault-dev-secret-change-in-production-min-32-chars'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',

  maxFileSizeMb: parseInt(process.env.MAX_FILE_SIZE_MB, 10) || 25,
  defaultStorageQuotaMb: parseInt(process.env.DEFAULT_STORAGE_QUOTA_MB, 10) || 500,
  storageProvider: (process.env.STORAGE_PROVIDER || 'local').toLowerCase(),
  localUploadDir: path.resolve(
    __dirname,
    '..',
    process.env.LOCAL_UPLOAD_DIR || 'uploads'
  ),

  s3: {
    bucket: process.env.S3_BUCKET || '',
    region: process.env.S3_REGION || 'us-east-1',
    accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
    endpoint: process.env.S3_ENDPOINT || '',
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
  },

  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },

  ai: {
    provider: (process.env.AI_PROVIDER || 'auto').toLowerCase(),
    geminiApiKey: process.env.GEMINI_API_KEY || '',
    geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
    geminiEmbeddingModel:
      process.env.GEMINI_EMBEDDING_MODEL || 'text-embedding-004',
    openaiApiKey: process.env.OPENAI_API_KEY || '',
    openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    openaiEmbeddingModel:
      process.env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small',
  },

  smtp: {
    host: process.env.SMTP_HOST || '',
    port: parseInt(process.env.SMTP_PORT, 10) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'DocuVault <noreply@docuvault.app>',
  },

  enableOcr: process.env.ENABLE_OCR !== 'false',
  ocrLang: process.env.OCR_LANG || 'eng',
};

if (env.isProd && !env.jwtSecret) {
  throw new Error('JWT_SECRET environment variable must be set in production.');
}

if (env.clientUrl && !env.corsOrigins.includes(env.clientUrl)) {
  env.corsOrigins.push(env.clientUrl);
}

module.exports = env;
