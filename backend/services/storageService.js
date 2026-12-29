const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const { Readable } = require('stream');
const env = require('../config/env');
const AppError = require('../utils/AppError');

let s3Client = null;
let s3Sdk = null;
let cloudinaryClient = null;

const getActiveProvider = () => {
  if (env.storageProvider === 's3') {
    if (env.s3.bucket && env.s3.accessKeyId && env.s3.secretAccessKey) {
      return 's3';
    }
    if (!env.isTest) {
      console.warn('STORAGE_PROVIDER=s3 requested but credentials missing; falling back to local storage.');
    }
  }
  if (env.storageProvider === 'cloudinary') {
    if (env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret) {
      return 'cloudinary';
    }
    if (!env.isTest) {
      console.warn('STORAGE_PROVIDER=cloudinary requested but credentials missing; falling back to local storage.');
    }
  }
  return 'local';
};

const ensureLocalDir = async () => {
  await fsp.mkdir(env.localUploadDir, { recursive: true });
};

const resolveLocalPath = (storageKey) => {
  const safeBase = path.basename(storageKey);
  const fullPath = path.resolve(env.localUploadDir, safeBase);
  if (!fullPath.startsWith(env.localUploadDir)) {
    throw new AppError('Invalid storage path.', 400, 'INVALID_PATH');
  }
  return fullPath;
};

const getS3Client = () => {
  if (!s3Client) {
    s3Sdk = require('@aws-sdk/client-s3');
    const config = {
      region: env.s3.region,
      credentials: {
        accessKeyId: env.s3.accessKeyId,
        secretAccessKey: env.s3.secretAccessKey,
      },
    };
    if (env.s3.endpoint) {
      config.endpoint = env.s3.endpoint;
      config.forcePathStyle = env.s3.forcePathStyle;
    }
    s3Client = new s3Sdk.S3Client(config);
  }
  return { client: s3Client, sdk: s3Sdk };
};

const getCloudinary = () => {
  if (!cloudinaryClient) {
    const cloudinary = require('cloudinary').v2;
    cloudinary.config({
      cloud_name: env.cloudinary.cloudName,
      api_key: env.cloudinary.apiKey,
      api_secret: env.cloudinary.apiSecret,
      secure: true,
    });
    cloudinaryClient = cloudinary;
  }
  return cloudinaryClient;
};

const uploadFile = async ({ buffer, storageKey, mimeType }) => {
  const provider = getActiveProvider();

  if (provider === 's3') {
    const { client, sdk } = getS3Client();
    await client.send(
      new sdk.PutObjectCommand({
        Bucket: env.s3.bucket,
        Key: storageKey,
        Body: buffer,
        ContentType: mimeType,
      })
    );
    return { provider: 's3', storageKey, storageUrl: '' };
  }

  if (provider === 'cloudinary') {
    const cloudinary = getCloudinary();
    const result = await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          public_id: `docuvault/${storageKey.replace(/\.[^.]+$/, '')}`,
          resource_type: 'auto',
          overwrite: true,
        },
        (err, res) => (err ? reject(err) : resolve(res))
      );
      Readable.from(buffer).pipe(uploadStream);
    });
    return {
      provider: 'cloudinary',
      storageKey: result.public_id,
      storageUrl: result.secure_url,
    };
  }

  // Local storage
  await ensureLocalDir();
  const filePath = resolveLocalPath(storageKey);
  await fsp.writeFile(filePath, buffer);
  return { provider: 'local', storageKey: path.basename(storageKey), storageUrl: '' };
};

const getFileBuffer = async ({ storageKey, storageProvider = 'local', storageUrl = '' }) => {
  if (storageProvider === 's3') {
    const { client, sdk } = getS3Client();
    const resp = await client.send(
      new sdk.GetObjectCommand({
        Bucket: env.s3.bucket,
        Key: storageKey,
      })
    );
    const chunks = [];
    for await (const chunk of resp.Body) {
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }

  if (storageProvider === 'cloudinary' && storageUrl) {
    const resp = await fetch(storageUrl);
    if (!resp.ok) {
      throw new AppError('Failed to fetch file from cloud storage.', 502, 'STORAGE_ERROR');
    }
    const arrayBuffer = await resp.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  const filePath = resolveLocalPath(storageKey);
  try {
    return await fsp.readFile(filePath);
  } catch (err) {
    if (err.code === 'ENOENT') {
      throw new AppError('Stored file not found on disk.', 404, 'FILE_MISSING');
    }
    throw err;
  }
};

const createFileStream = ({ storageKey, storageProvider = 'local' }) => {
  if (storageProvider !== 'local') {
    return null;
  }
  const filePath = resolveLocalPath(storageKey);
  if (!fs.existsSync(filePath)) {
    throw new AppError('Stored file not found on disk.', 404, 'FILE_MISSING');
  }
  return fs.createReadStream(filePath);
};

const deleteFile = async ({ storageKey, storageProvider = 'local' }) => {
  try {
    if (storageProvider === 's3') {
      const { client, sdk } = getS3Client();
      await client.send(
        new sdk.DeleteObjectCommand({
          Bucket: env.s3.bucket,
          Key: storageKey,
        })
      );
      return;
    }

    if (storageProvider === 'cloudinary') {
      const cloudinary = getCloudinary();
      await cloudinary.uploader.destroy(storageKey, { resource_type: 'raw' }).catch(() => {});
      await cloudinary.uploader.destroy(storageKey, { resource_type: 'image' }).catch(() => {});
      return;
    }

    const filePath = resolveLocalPath(storageKey);
    await fsp.unlink(filePath).catch((err) => {
      if (err.code !== 'ENOENT') throw err;
    });
  } catch (err) {
    if (!env.isTest) {
      console.warn('Warning: failed to delete stored file:', err.message);
    }
  }
};

module.exports = {
  getActiveProvider,
  ensureLocalDir,
  uploadFile,
  getFileBuffer,
  createFileStream,
  deleteFile,
};
