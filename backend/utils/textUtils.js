const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'has', 'have',
  'had', 'he', 'in', 'is', 'it', 'its', 'of', 'on', 'or', 'that', 'the', 'to',
  'was', 'were', 'will', 'with', 'this', 'these', 'those', 'their', 'they',
  'them', 'then', 'than', 'but', 'not', 'can', 'could', 'would', 'should',
  'may', 'might', 'must', 'about', 'into', 'over', 'after', 'before', 'between',
  'under', 'again', 'further', 'once', 'here', 'there', 'when', 'where', 'why',
  'how', 'all', 'any', 'both', 'each', 'few', 'more', 'most', 'other', 'some',
  'such', 'no', 'nor', 'only', 'own', 'same', 'so', 'too', 'very', 'just', 'also',
  'been', 'being', 'do', 'does', 'did', 'doing', 'if', 'because', 'until',
  'while', 'our', 'your', 'you', 'we', 'me', 'my', 'i', 'she', 'her', 'his',
  'him', 'who', 'whom', 'which', 'what', 'whose', 'up', 'down', 'out', 'off',
  'above', 'below', 'using', 'used', 'use', 'make', 'made', 'like', 'well',
  'document', 'file', 'page', 'section', 'text',
]);

const normalizeWhitespace = (text = '') =>
  String(text).replace(/\r\n/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();

const tokenize = (text = '') => {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));
};

const splitSentences = (text = '') => {
  const cleaned = normalizeWhitespace(text);
  if (!cleaned) return [];
  const raw = cleaned
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 20);
  if (raw.length === 0 && cleaned.length > 0) return [cleaned];
  return raw;
};

/**
 * Split document text into overlapping chunks suitable for RAG.
 */
const chunkText = (text = '', chunkSize = 900, overlap = 150) => {
  const cleaned = normalizeWhitespace(text);
  if (!cleaned) return [];
  if (cleaned.length <= chunkSize) return [cleaned];

  const chunks = [];
  let start = 0;
  while (start < cleaned.length) {
    let end = Math.min(start + chunkSize, cleaned.length);
    if (end < cleaned.length) {
      const lastPeriod = cleaned.lastIndexOf('.', end);
      const lastNewline = cleaned.lastIndexOf('\n', end);
      const breakPoint = Math.max(lastPeriod, lastNewline);
      if (breakPoint > start + chunkSize * 0.5) {
        end = breakPoint + 1;
      }
    }
    const piece = cleaned.slice(start, end).trim();
    if (piece.length > 0) {
      chunks.push(piece);
    }
    if (end >= cleaned.length) break;
    start = Math.max(end - overlap, start + 1);
  }
  return chunks;
};

/**
 * Deterministic hashed bag-of-words embedding vector (fallback when no external embedding API is configured).
 */
const computeLocalEmbedding = (text = '', dims = 192) => {
  const vec = new Array(dims).fill(0);
  const tokens = tokenize(text);
  if (tokens.length === 0) return vec;

  const freq = new Map();
  for (const t of tokens) {
    freq.set(t, (freq.get(t) || 0) + 1);
  }

  for (const [token, count] of freq.entries()) {
    const weight = 1 + Math.log(count);
    let h1 = 2166136261;
    let h2 = 0;
    for (let i = 0; i < token.length; i++) {
      const ch = token.charCodeAt(i);
      h1 ^= ch;
      h1 = Math.imul(h1, 16777619);
      h2 = (h2 * 31 + ch) | 0;
    }
    const idx = Math.abs(h1) % dims;
    const sign = (h2 & 1) === 0 ? 1 : -1;
    vec[idx] += sign * weight;
  }

  // L2 normalize
  let norm = 0;
  for (let i = 0; i < dims; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm);
  if (norm > 0) {
    for (let i = 0; i < dims; i++) {
      vec[i] = Number((vec[i] / norm).toFixed(6));
    }
  }
  return vec;
};

const cosineSimilarity = (a = [], b = []) => {
  if (!a.length || !b.length || a.length !== b.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom === 0 ? 0 : dot / denom;
};

const keywordOverlapScore = (query, text) => {
  const qTokens = new Set(tokenize(query));
  if (qTokens.size === 0) return 0;
  const tTokens = tokenize(text);
  if (tTokens.length === 0) return 0;
  let matches = 0;
  const seen = new Set();
  for (const t of tTokens) {
    if (qTokens.has(t) && !seen.has(t)) {
      seen.add(t);
      matches += 1;
    }
  }
  return matches / qTokens.size;
};

const extractKeywords = (text = '', limit = 10) => {
  const tokens = tokenize(text);
  const counts = new Map();
  for (const t of tokens) {
    counts.set(t, (counts.get(t) || 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word]) => word);
};

const rankSentences = (text = '') => {
  const sentences = splitSentences(text);
  if (sentences.length === 0) return [];

  const freq = new Map();
  for (const s of sentences) {
    for (const t of tokenize(s)) {
      freq.set(t, (freq.get(t) || 0) + 1);
    }
  }

  return sentences
    .map((sentence, index) => {
      const tokens = tokenize(sentence);
      if (tokens.length === 0) return { sentence, index, score: 0 };
      const sum = tokens.reduce((acc, t) => acc + (freq.get(t) || 0), 0);
      const lengthPenalty = Math.sqrt(tokens.length);
      const positionBonus = index === 0 ? 1.25 : index < 3 ? 1.1 : 1.0;
      const numericBonus = /\b(\d{4}|\d+%|deadline|due|total|budget|date|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b/i.test(
        sentence
      )
        ? 1.15
        : 1.0;
      return {
        sentence,
        index,
        score: (sum / lengthPenalty) * positionBonus * numericBonus,
      };
    })
    .sort((a, b) => b.score - a.score);
};

const extractiveSummarize = (text = '', title = 'Document') => {
  const cleaned = normalizeWhitespace(text);
  if (!cleaned) {
    return {
      short: `No extractable text was found in "${title}".`,
      medium: `No extractable text was found in "${title}". Try uploading a text-based PDF, DOCX, TXT, CSV, XLSX, or clear image for OCR.`,
      detailed: `No extractable text could be recovered from "${title}".`,
      keyPoints: [],
      keywords: [],
    };
  }

  const ranked = rankSentences(cleaned);
  const pickOrdered = (n) =>
    ranked
      .slice(0, n)
      .sort((a, b) => a.index - b.index)
      .map((item) => item.sentence)
      .join(' ');

  const short = pickOrdered(Math.min(2, ranked.length)) || cleaned.slice(0, 280);
  const medium = pickOrdered(Math.min(5, ranked.length)) || cleaned.slice(0, 700);
  const detailed = pickOrdered(Math.min(10, ranked.length)) || cleaned.slice(0, 1500);
  const keyPoints = ranked
    .slice(0, Math.min(6, ranked.length))
    .map((item) => item.sentence.slice(0, 240));
  const keywords = extractKeywords(cleaned, 10);

  return { short, medium, detailed, keyPoints, keywords };
};

module.exports = {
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
};
