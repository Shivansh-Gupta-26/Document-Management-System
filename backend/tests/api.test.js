process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-key-for-docuvault-integration-tests-12345';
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

let userAToken = '';
let userBToken = '';
let userBId = '';
let rootFolderId = '';
let childFolderId = '';
let docId = '';
let duplicateDocId = '';
let version1Id = '';
let shareId = '';
let shareLinkToken = '';

before(async () => {
  tempUploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'docuvault-test-'));
  env.localUploadDir = tempUploadDir;

  mongod = await MongoMemoryServer.create();
  await connectDB(mongod.getUri());
  app = createApp();
});

after(async () => {
  await disconnectDB();
  if (mongod) await mongod.stop();
  if (tempUploadDir) {
    await fs.rm(tempUploadDir, { recursive: true, force: true }).catch(() => {});
  }
});

describe('DocuVault API Integration Tests', () => {
  it('GET /api/health returns healthy status and AI mode', async () => {
    const res = await request(app).get('/api/health').expect(200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.storageProvider, 'local');
    assert.equal(res.body.ai.mode, 'local-fallback');
  });

  it('rejects unauthenticated requests to protected endpoints', async () => {
    await request(app).get('/api/documents').expect(401);
    await request(app).get('/api/folders').expect(401);
    await request(app).get('/api/dashboard/stats').expect(401);
    await request(app).post('/api/ai/chat').send({ question: 'test' }).expect(401);
  });

  it('registers two users, prevents duplicate email, and logs in', async () => {
    const regA = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Alice Owner', email: 'alice@docuvault.test', password: 'Password123!' })
      .expect(201);
    assert.equal(regA.body.success, true);
    assert.ok(regA.body.token);
    userAToken = regA.body.token;

    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Alice Dup', email: 'alice@docuvault.test', password: 'Password123!' })
      .expect(409);

    const regB = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Bob Viewer', email: 'bob@docuvault.test', password: 'Password123!' })
      .expect(201);
    userBToken = regB.body.token;
    userBId = regB.body.user.id;

    await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@docuvault.test', password: 'WrongPassword' })
      .expect(401);

    const loginA = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@docuvault.test', password: 'Password123!' })
      .expect(200);
    assert.ok(loginA.body.token);
    assert.equal(loginA.body.user.passwordHash, undefined);
  });

  it('handles forgot password and reset password flow', async () => {
    const forgot = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'bob@docuvault.test' })
      .expect(200);
    assert.ok(forgot.body.devResetToken);

    await request(app)
      .post('/api/auth/reset-password')
      .send({ token: forgot.body.devResetToken, newPassword: 'NewPassword456!' })
      .expect(200);

    await request(app)
      .post('/api/auth/login')
      .send({ email: 'bob@docuvault.test', password: 'NewPassword456!' })
      .expect(200);
  });

  it('creates nested folders, lists tree, and blocks cross-user access', async () => {
    const rootRes = await request(app)
      .post('/api/folders')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ name: 'University Projects', color: '#4F46E5' })
      .expect(201);
    rootFolderId = rootRes.body.folder._id;

    const childRes = await request(app)
      .post('/api/folders')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ name: 'AI Research', parentFolderId: rootFolderId })
      .expect(201);
    childFolderId = childRes.body.folder._id;
    assert.equal(childRes.body.folder.path, '/University Projects/AI Research');

    const treeRes = await request(app)
      .get('/api/folders?tree=true')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    assert.equal(treeRes.body.tree.length, 1);
    assert.equal(treeRes.body.tree[0].children.length, 1);

    // Bob cannot view Alice's private folder
    await request(app)
      .get(`/api/folders/${rootFolderId}`)
      .set('Authorization', `Bearer ${userBToken}`)
      .expect(404);
  });

  it('uploads documents, detects duplicates by SHA-256, and rejects disallowed extensions', async () => {
    const sampleContent = Buffer.from(
      [
        'Project Apollo Technical Proposal',
        'Overview: This document outlines the architecture for the AI-powered DocuVault platform.',
        'The backend uses Node.js, Express, and MongoDB with JWT authentication and role-based access control.',
        'Key Milestone: The initial prototype submission deadline is March 15, 2027.',
        'Final defense presentation deadline is April 30, 2027 with full test coverage.',
        'Security measures include bcrypt password hashing, rate limiting, and SHA-256 duplicate detection.',
      ].join('\n\n')
    );

    const up1 = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${userAToken}`)
      .field('folderId', childFolderId)
      .field('tags', 'proposal,ai,capstone')
      .field('description', 'Capstone architecture proposal')
      .attach('file', sampleContent, 'apollo-proposal.txt')
      .expect(201);

    docId = up1.body.document._id;
    assert.equal(up1.body.document.extension, '.txt');
    assert.equal(up1.body.duplicates.length, 0);

    // Upload duplicate content
    const up2 = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${userAToken}`)
      .attach('file', sampleContent, 'apollo-copy.txt')
      .expect(201);
    duplicateDocId = up2.body.document._id;
    assert.equal(up2.body.duplicates.length, 1);

    // Disallowed executable upload
    await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${userAToken}`)
      .attach('file', Buffer.from('bad'), 'malware.exe')
      .expect(400);

    const dupRes = await request(app)
      .get('/api/documents/duplicates')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    assert.equal(dupRes.body.duplicateGroups.length, 1);
    assert.equal(dupRes.body.duplicateGroups[0].count, 2);
  });

  it('downloads and previews document and prevents unauthorized access', async () => {
    const dl = await request(app)
      .get(`/api/documents/${docId}/download`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    assert.ok(dl.text.includes('Project Apollo'));

    const pv = await request(app)
      .get(`/api/documents/${docId}/preview`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    assert.ok(pv.headers['content-disposition'].startsWith('inline'));

    // Bob has no access yet
    await request(app)
      .get(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${userBToken}`)
      .expect(403);
    await request(app)
      .get(`/api/documents/${docId}/download`)
      .set('Authorization', `Bearer ${userBToken}`)
      .expect(403);
  });

  it('updates metadata, renames, favorites, and searches documents', async () => {
    const upd = await request(app)
      .put(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ title: 'Apollo Proposal Final.txt', tags: ['apollo', 'ai', 'proposal'] })
      .expect(200);
    assert.equal(upd.body.document.title, 'Apollo Proposal Final.txt');

    const fav = await request(app)
      .patch(`/api/documents/${docId}/favorite`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    assert.equal(fav.body.isFavorite, true);

    const search = await request(app)
      .get('/api/documents?search=defense')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    assert.ok(search.body.documents.some((d) => d._id === docId));
  });

  it('supports AI summarization, RAG chat with citations, and semantic search', async () => {
    const sumRes = await request(app)
      .post(`/api/ai/summarize/${docId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({})
      .expect(200);
    assert.ok(sumRes.body.summary.short.length > 0);
    assert.ok(sumRes.body.summary.medium.length > 0);
    assert.ok(sumRes.body.summary.detailed.length > 0);
    assert.ok(sumRes.body.summary.keywords.length > 0);

    const chatRes = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ documentId: docId, question: 'What are the deadlines mentioned?' })
      .expect(200);
    assert.ok(chatRes.body.answer.toLowerCase().includes('march') || chatRes.body.answer.toLowerCase().includes('deadline'));
    assert.ok(chatRes.body.citations.length > 0);

    // Bob cannot chat with Alice's private document
    await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ documentId: docId, question: 'Steal secrets' })
      .expect(403);

    const semRes = await request(app)
      .get('/api/ai/search?q=MongoDB+JWT+security')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    assert.ok(semRes.body.results.length >= 1);
  });

  it('manages sharing permissions (read-only vs edit), revocation, and expiring share links', async () => {
    const shareRes = await request(app)
      .post('/api/shares')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ documentId: docId, userId: userBId, permission: 'read' })
      .expect(201);
    shareId = shareRes.body.share._id;

    // Bob can now read, NOT edit
    await request(app)
      .get(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${userBToken}`)
      .expect(200);
    await request(app)
      .put(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ description: 'Unauthorized edit' })
      .expect(403);

    // Upgrade to edit
    await request(app)
      .patch(`/api/shares/${shareId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ permission: 'edit' })
      .expect(200);

    await request(app)
      .put(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ description: 'Authorized collaborator edit' })
      .expect(200);

    // Bob still cannot delete Alice's document
    await request(app)
      .delete(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${userBToken}`)
      .expect(403);

    // Revoke Bob's access
    await request(app)
      .delete(`/api/shares/${shareId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);

    await request(app)
      .get(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${userBToken}`)
      .expect(403);

    // Expiring public share link
    const linkRes = await request(app)
      .post('/api/shares/link')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ documentId: docId, permission: 'read', expiresInHours: 24 })
      .expect(201);
    shareLinkToken = linkRes.body.share.shareToken;

    const pubInfo = await request(app)
      .get(`/api/shares/public/${shareLinkToken}`)
      .expect(200);
    assert.equal(pubInfo.body.document.title, 'Apollo Proposal Final.txt');

    // Revoke share link
    await request(app)
      .delete(`/api/shares/${linkRes.body.share._id}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    await request(app).get(`/api/shares/public/${shareLinkToken}`).expect(404);
  });

  it('tracks document version history, upload new version, and restore previous version', async () => {
    const v2 = await request(app)
      .post(`/api/documents/${docId}/versions`)
      .set('Authorization', `Bearer ${userAToken}`)
      .field('changeNote', 'Updated budget section')
      .attach('file', Buffer.from('Version 2 updated content with new budget details.'), 'apollo-v2.txt')
      .expect(201);
    assert.equal(v2.body.currentVersion, 2);

    const list = await request(app)
      .get(`/api/documents/${docId}/versions`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    assert.equal(list.body.versions.length, 2);
    version1Id = list.body.versions.find((v) => v.versionNumber === 1)._id;

    const dlV1 = await request(app)
      .get(`/api/documents/${docId}/versions/${version1Id}/download`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    assert.ok(dlV1.text.includes('Project Apollo'));

    const restore = await request(app)
      .post(`/api/documents/${docId}/versions/${version1Id}/restore`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    assert.equal(restore.body.currentVersion, 3);
  });

  it('handles soft delete, restore, permanent delete, dashboard stats, and activity logs', async () => {
    await request(app)
      .delete(`/api/documents/${duplicateDocId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);

    await request(app)
      .post(`/api/documents/${duplicateDocId}/restore`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);

    await request(app)
      .delete(`/api/documents/${duplicateDocId}/permanent`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);

    const stats = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    assert.equal(stats.body.stats.totalDocuments, 1);
    assert.equal(stats.body.stats.totalFolders, 2);
    assert.ok(stats.body.stats.storageUsed > 0);

    const acts = await request(app)
      .get('/api/activities')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    assert.ok(acts.body.activities.length >= 5);
  });
});
