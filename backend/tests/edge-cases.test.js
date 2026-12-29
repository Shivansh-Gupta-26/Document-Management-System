process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-key-for-docuvault-edge-case-tests-67890';
process.env.STORAGE_PROVIDER = 'local';
process.env.AI_PROVIDER = 'local';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs/promises');
const path = require('path');
const os = require('os');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const env = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const createApp = require('../app');

let mongod;
let app;
let tempUploadDir;
let ownerToken = '';
let collaboratorId = '';
let docId = '';

before(async () => {
  tempUploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'docuvault-edge-'));
  env.localUploadDir = tempUploadDir;

  mongod = await MongoMemoryServer.create();
  await connectDB(mongod.getUri());
  app = createApp();

  const owner = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Edge Owner', email: 'edge-owner@docuvault.test', password: 'StrongPassword123!' })
    .expect(201);
  ownerToken = owner.body.token;

  const collab = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Edge Collab', email: 'edge-collab@docuvault.test', password: 'StrongPassword123!' })
    .expect(201);
  collaboratorId = collab.body.user.id;

  const upload = await request(app)
    .post('/api/documents/upload')
    .set('Authorization', `Bearer ${ownerToken}`)
    .attach('file', Buffer.from('Edge case test document content.'), 'edge.txt')
    .expect(201);
  docId = upload.body.document._id;
});

after(async () => {
  await disconnectDB();
  if (mongod) await mongod.stop();
  if (tempUploadDir) {
    await fs.rm(tempUploadDir, { recursive: true, force: true }).catch(() => {});
  }
});

describe('DocuVault Security & Edge-Case Integration Tests', () => {
  it('returns 403 CORS_DENIED for disallowed origins', async () => {
    const res = await request(app)
      .get('/api/health')
      .set('Origin', 'https://untrusted-origin.example')
      .expect(403);
    assert.equal(res.body.code, 'CORS_DENIED');
  });

  it('includes uptimeSeconds in health response', async () => {
    const res = await request(app).get('/api/health').expect(200);
    assert.equal(typeof res.body.uptimeSeconds, 'number');
    assert.ok(res.body.uptimeSeconds >= 0);
  });

  it('rejects oversized passwords and invalid avatar URLs', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Too Long', email: 'long@docuvault.test', password: 'x'.repeat(129) })
      .expect(400);

    await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ avatar: 'javascript:alert(1)' })
      .expect(400);

    const okProfile = await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ avatar: 'https://example.com/avatar.png', bio: 'Testing profile updates' })
      .expect(200);
    assert.equal(okProfile.body.user.avatar, 'https://example.com/avatar.png');
  });

  it('rejects malformed parentId query on folder listing', async () => {
    const res = await request(app)
      .get('/api/folders?parentId=not-an-object-id')
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(400);
    assert.equal(res.body.code, 'INVALID_ID');
  });

  it('validates share expiry bounds and malformed share tokens', async () => {
    await request(app)
      .post('/api/shares')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ documentId: docId, userId: collaboratorId, permission: 'read', expiresInHours: -5 })
      .expect(400);

    await request(app)
      .post('/api/shares')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ documentId: docId, userId: collaboratorId, permission: 'read', expiresInHours: 99999 })
      .expect(400);

    await request(app).get('/api/shares/public/not-a-hex-token!').expect(404);
    await request(app).get('/api/shares/public/short/file').expect(404);
  });

  it('rejects non-string activity query filters cleanly without 500', async () => {
    const res = await request(app)
      .get('/api/activities?action[$ne]=USER_LOGIN')
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);
    assert.equal(res.body.success, true);
  });

  it('rejects overly long AI chat questions', async () => {
    const res = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ documentId: docId, question: 'a'.repeat(2001) })
      .expect(400);
    assert.equal(res.body.code, 'VALIDATION_ERROR');
  });
});
