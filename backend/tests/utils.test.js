const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  getExtension,
  isAllowedFile,
  normalizeMimeType,
  getFileCategory,
  generateStorageKey,
  sanitizeDisplayName,
  computeSha256,
  formatBytes,
  safeContentDisposition,
} = require('../utils/fileUtils');
const {
  normalizeWhitespace,
  tokenize,
  splitSentences,
  chunkText,
  computeLocalEmbedding,
  cosineSimilarity,
  keywordOverlapScore,
  extractKeywords,
  rankSentences,
  extractiveSummarize,
} = require('../utils/textUtils');
const AppError = require('../utils/AppError');

describe('fileUtils unit tests', () => {
  it('extracts lowercase file extensions', () => {
    assert.equal(getExtension('Report.PDF'), '.pdf');
    assert.equal(getExtension('archive.tar.gz'), '.gz');
    assert.equal(getExtension('README'), '');
    assert.equal(getExtension(), '');
  });

  it('validates allowed extensions and mime types', () => {
    assert.equal(isAllowedFile('notes.txt', 'text/plain'), true);
    assert.equal(isAllowedFile('doc.pdf', 'application/pdf'), true);
    assert.equal(isAllowedFile('sheet.csv', 'text/csv'), true);
    assert.equal(isAllowedFile('photo.PNG', 'image/png'), true);
    assert.equal(isAllowedFile('blob.pdf', 'application/octet-stream'), true);
    assert.equal(isAllowedFile('malware.exe', 'application/octet-stream'), false);
    assert.equal(isAllowedFile('script.js', 'application/javascript'), false);
    assert.equal(isAllowedFile('fake.pdf', 'application/x-msdownload'), false);
  });

  it('normalizes fallback and alias mime types', () => {
    assert.equal(normalizeMimeType('a.pdf', 'application/octet-stream'), 'application/pdf');
    assert.equal(normalizeMimeType('a.csv', 'text/plain'), 'text/csv');
    assert.equal(normalizeMimeType('photo.jpg', 'image/jpg'), 'image/jpeg');
    assert.equal(normalizeMimeType('a.unknown', ''), 'application/octet-stream');
    assert.equal(normalizeMimeType('a.txt', 'text/plain'), 'text/plain');
  });

  it('maps extensions and names to categories', () => {
    assert.equal(getFileCategory('.pdf'), 'pdf');
    assert.equal(getFileCategory('resume.docx'), 'document');
    assert.equal(getFileCategory('budget.xlsx'), 'spreadsheet');
    assert.equal(getFileCategory('notes.txt'), 'text');
    assert.equal(getFileCategory('avatar.jpeg'), 'image');
    assert.equal(getFileCategory('archive.zip'), 'other');
  });

  it('generates unique storage keys preserving only allowed extensions', () => {
    const k1 = generateStorageKey('report.pdf');
    const k2 = generateStorageKey('report.pdf');
    assert.notEqual(k1, k2);
    assert.ok(k1.endsWith('.pdf'));

    const unsafe = generateStorageKey('shell.sh');
    assert.ok(!unsafe.endsWith('.sh'));
  });

  it('sanitizes display names safely', () => {
    assert.equal(sanitizeDisplayName('my<file>:name?.pdf'), 'my_file__name_.pdf');
    assert.equal(sanitizeDisplayName('line1\r\nline2\tfile'), 'line1 line2 file');
    assert.equal(sanitizeDisplayName('   '), 'untitled');
    assert.equal(sanitizeDisplayName('a'.repeat(250)).length, 200);
  });

  it('computes deterministic SHA-256 digests', () => {
    const hash = computeSha256(Buffer.from('DocuVault'));
    assert.equal(hash.length, 64);
    assert.equal(hash, computeSha256(Buffer.from('DocuVault')));
    assert.notEqual(hash, computeSha256(Buffer.from('DocuVault!')));
  });

  it('formats byte sizes cleanly', () => {
    assert.equal(formatBytes(0), '0 B');
    assert.equal(formatBytes(-5), '0 B');
    assert.equal(formatBytes(512), '512 B');
    assert.equal(formatBytes(1024), '1.00 KB');
    assert.equal(formatBytes(1024 * 1024 * 2.5), '2.50 MB');
  });

  it('builds safe Content-Disposition headers', () => {
    const header = safeContentDisposition('attachment', 'my "report" 2027.pdf');
    assert.ok(header.startsWith('attachment; filename="my _report_ 2027.pdf";'));
    assert.ok(header.includes("filename*=UTF-8''my%20_report_%202027.pdf"));
  });
});

describe('textUtils unit tests', () => {
  it('normalizes whitespace and line endings', () => {
    assert.equal(normalizeWhitespace('hello\r\n\r\n\r\nworld   test\t!'), 'hello\n\nworld test !');
  });

  it('tokenizes text removing stop words and standalone numbers', () => {
    const tokens = tokenize('The quick brown fox jumps over 123 lazy dogs in 2026.');
    assert.ok(tokens.includes('quick'));
    assert.ok(tokens.includes('fox'));
    assert.ok(!tokens.includes('the'));
    assert.ok(!tokens.includes('123'));
  });

  it('splits sentences and falls back for short single strings', () => {
    const multi = splitSentences('First sentence is long enough. Second sentence is also long enough.');
    assert.equal(multi.length, 2);
    assert.deepEqual(splitSentences('Short line'), ['Short line']);
    assert.deepEqual(splitSentences('   '), []);
  });

  it('chunks long text with overlap', () => {
    const longText = Array.from({ length: 40 }, (_, i) => `Sentence number ${i} explains the DocuVault RAG pipeline.`).join(' ');
    const chunks = chunkText(longText, 300, 50);
    assert.ok(chunks.length > 2);
    assert.ok(chunks.every((c) => c.length > 0));
    assert.deepEqual(chunkText(''), []);
    assert.deepEqual(chunkText('Short text'), ['Short text']);
  });

  it('computes L2-normalized local embeddings and cosine similarity', () => {
    const a = computeLocalEmbedding('MongoDB Node Express security authentication');
    const b = computeLocalEmbedding('Express MongoDB authentication JWT');
    const c = computeLocalEmbedding('Banana strawberry mango smoothie recipe');

    assert.equal(a.length, 192);
    assert.ok(cosineSimilarity(a, b) > cosineSimilarity(a, c));
    assert.equal(cosineSimilarity([], a), 0);
    assert.equal(cosineSimilarity([1, 2], [1, 2, 3]), 0);
    assert.equal(cosineSimilarity([0, 0], [0, 0]), 0);
  });

  it('scores keyword overlap and extracts frequent keywords', () => {
    assert.equal(keywordOverlapScore('mongodb security', 'MongoDB ensures strong security controls'), 1);
    assert.equal(keywordOverlapScore('quantum', 'MongoDB ensures strong security controls'), 0);
    assert.equal(keywordOverlapScore('', 'Some text'), 0);

    const kws = extractKeywords('security security security encryption encryption audit', 2);
    assert.deepEqual(kws, ['security', 'encryption']);
  });

  it('ranks sentences and produces extractive summaries', () => {
    const sample = [
      'DocuVault is a secure enterprise document management platform.',
      'The budget deadline is March 15, 2027 with a 25% efficiency target.',
      'Users can share files with granular read and edit permissions.',
    ].join(' ');

    const ranked = rankSentences(sample);
    assert.equal(ranked.length, 3);

    const summary = extractiveSummarize(sample, 'Budget Doc');
    assert.ok(summary.short.length > 0);
    assert.ok(summary.medium.length > 0);
    assert.ok(summary.detailed.length > 0);
    assert.ok(summary.keyPoints.length > 0);
    assert.ok(summary.keywords.length > 0);

    const empty = extractiveSummarize('', 'Empty File');
    assert.ok(empty.short.includes('No extractable text'));
    assert.deepEqual(empty.keywords, []);
  });
});

describe('AppError unit tests', () => {
  it('stores statusCode, code, details, and operational flag', () => {
    const err = new AppError('Bad request', 400, 'BAD_INPUT', { field: 'email' });
    assert.equal(err instanceof Error, true);
    assert.equal(err.message, 'Bad request');
    assert.equal(err.statusCode, 400);
    assert.equal(err.code, 'BAD_INPUT');
    assert.deepEqual(err.details, { field: 'email' });
    assert.equal(err.isOperational, true);
  });
});
