const env = require('../config/env');
const {
  chunkText,
  computeLocalEmbedding,
  cosineSimilarity,
  keywordOverlapScore,
  extractiveSummarize,
  splitSentences,
  normalizeWhitespace,
} = require('../utils/textUtils');

/**
 * Resolve which AI provider is active based on env config.
 */
const resolveProviders = () => {
  const pref = env.ai.provider;
  const hasGemini = Boolean(env.ai.geminiApiKey);
  const hasOpenAI = Boolean(env.ai.openaiApiKey);

  if (pref === 'local') {
    return { llm: 'local', embedding: 'local', mode: 'local-fallback' };
  }
  if (pref === 'gemini' && hasGemini) {
    return { llm: 'gemini', embedding: 'gemini', mode: 'cloud-llm' };
  }
  if (pref === 'openai' && hasOpenAI) {
    return { llm: 'openai', embedding: 'openai', mode: 'cloud-llm' };
  }
  // auto
  if (hasGemini) return { llm: 'gemini', embedding: 'gemini', mode: 'cloud-llm' };
  if (hasOpenAI) return { llm: 'openai', embedding: 'openai', mode: 'cloud-llm' };
  return { llm: 'local', embedding: 'local', mode: 'local-fallback' };
};

const getAiStatus = () => {
  const resolved = resolveProviders();
  return {
    provider: resolved.llm,
    embeddingProvider: resolved.embedding,
    mode: resolved.mode,
    geminiConfigured: Boolean(env.ai.geminiApiKey),
    openaiConfigured: Boolean(env.ai.openaiApiKey),
    ocrEnabled: env.enableOcr,
    model:
      resolved.llm === 'gemini'
        ? env.ai.geminiModel
        : resolved.llm === 'openai'
          ? env.ai.openaiModel
          : 'built-in-extractive-rag',
    note:
      resolved.mode === 'local-fallback'
        ? 'No external LLM API key configured. Using DocuVault built-in extractive summarization, TF-IDF embeddings, and grounded RAG citation engine. Set GEMINI_API_KEY or OPENAI_API_KEY in backend/.env to enable generative LLM responses.'
        : `Connected to ${resolved.llm.toUpperCase()} API for generative summarization, embeddings, and RAG Q&A.`,
  };
};

// ---------------- External API helpers ----------------

const callGeminiText = async (prompt, systemInstruction = '') => {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.ai.geminiModel
  )}:generateContent?key=${encodeURIComponent(env.ai.geminiApiKey)}`;

  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.2, maxOutputTokens: 1400 },
  };
  if (systemInstruction) {
    body.systemInstruction = { parts: [{ text: systemInstruction }] };
  }

  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`Gemini API error (${resp.status}): ${errText.slice(0, 200)}`);
  }

  const data = await resp.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
};

const callGeminiEmbedding = async (text) => {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.ai.geminiEmbeddingModel
  )}:embedContent?key=${encodeURIComponent(env.ai.geminiApiKey)}`;

  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      content: { parts: [{ text: text.slice(0, 6000) }] },
    }),
  });
  if (!resp.ok) {
    throw new Error(`Gemini embedding error (${resp.status})`);
  }
  const data = await resp.json();
  return data?.embedding?.values || [];
};

const callOpenAIText = async (prompt, systemInstruction = '') => {
  const messages = [];
  if (systemInstruction) messages.push({ role: 'system', content: systemInstruction });
  messages.push({ role: 'user', content: prompt });

  const resp = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${env.ai.openaiApiKey}`,
    },
    body: JSON.stringify({
      model: env.ai.openaiModel,
      messages,
      temperature: 0.2,
      max_tokens: 1400,
    }),
  });
  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`OpenAI API error (${resp.status}): ${errText.slice(0, 200)}`);
  }
  const data = await resp.json();
  return data?.choices?.[0]?.message?.content?.trim() || '';
};

const callOpenAIEmbedding = async (text) => {
  const resp = await fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${env.ai.openaiApiKey}`,
    },
    body: JSON.stringify({
      model: env.ai.openaiEmbeddingModel,
      input: text.slice(0, 6000),
    }),
  });
  if (!resp.ok) {
    throw new Error(`OpenAI embedding error (${resp.status})`);
  }
  const data = await resp.json();
  return data?.data?.[0]?.embedding || [];
};

const generateEmbedding = async (text, forcedProvider = null) => {
  const provider = forcedProvider || resolveProviders().embedding;
  if (provider === 'gemini') {
    try {
      const vec = await callGeminiEmbedding(text);
      if (vec.length) return { embedding: vec, provider: 'gemini' };
    } catch {
      // Fall back gracefully
    }
  }
  if (provider === 'openai') {
    try {
      const vec = await callOpenAIEmbedding(text);
      if (vec.length) return { embedding: vec, provider: 'openai' };
    } catch {
      // Fall back gracefully
    }
  }
  return { embedding: computeLocalEmbedding(text), provider: 'local' };
};

/**
 * Chunk document text and generate embeddings for RAG retrieval.
 */
const buildDocumentChunks = async (text) => {
  const cleaned = normalizeWhitespace(text);
  if (!cleaned) return { chunks: [], embeddingProvider: 'local' };

  const pieces = chunkText(cleaned, 900, 150).slice(0, 80); // cap for predictable storage & speed
  const preferred = resolveProviders().embedding;
  let actualProvider = preferred;
  const chunks = [];

  for (let i = 0; i < pieces.length; i++) {
    const res = await generateEmbedding(pieces[i], actualProvider);
    actualProvider = res.provider;
    chunks.push({
      index: i,
      text: pieces[i],
      embedding: res.embedding,
    });
  }

  return { chunks, embeddingProvider: actualProvider };
};

/**
 * Parse JSON safely from an LLM response (handles markdown code fences).
 */
const parseJsonBlock = (raw = '') => {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
};

/**
 * Generate short, medium, and detailed summaries + key points + keywords.
 */
const summarizeDocument = async ({ title, text }) => {
  const cleaned = normalizeWhitespace(text);
  const { llm } = resolveProviders();

  if (!cleaned) {
    return {
      ...extractiveSummarize('', title),
      provider: 'local',
      generatedAt: new Date(),
    };
  }

  if (llm === 'gemini' || llm === 'openai') {
    const systemPrompt =
      'You are DocuVault AI, an accurate document analyst. Respond ONLY with valid JSON containing keys: short (2 sentences), medium (1 concise paragraph), detailed (2-3 rich paragraphs), keyPoints (array of 4-6 concise bullet strings), keywords (array of 6-10 lowercase keywords). Base everything strictly on the provided document content.';
    const userPrompt = `Document Title: ${title}\n\nContent:\n${cleaned.slice(0, 24000)}`;

    try {
      const raw =
        llm === 'gemini'
          ? await callGeminiText(userPrompt, systemPrompt)
          : await callOpenAIText(userPrompt, systemPrompt);
      const parsed = parseJsonBlock(raw);
      if (parsed && (parsed.short || parsed.medium || parsed.detailed)) {
        return {
          short: String(parsed.short || ''),
          medium: String(parsed.medium || parsed.short || ''),
          detailed: String(parsed.detailed || parsed.medium || ''),
          keyPoints: Array.isArray(parsed.keyPoints)
            ? parsed.keyPoints.map(String).slice(0, 8)
            : [],
          keywords: Array.isArray(parsed.keywords)
            ? parsed.keywords.map((k) => String(k).toLowerCase()).slice(0, 12)
            : [],
          provider: llm,
          generatedAt: new Date(),
        };
      }
    } catch (err) {
      if (!env.isTest) {
        console.warn(`LLM summarize failed (${llm}), falling back to local:`, err.message);
      }
    }
  }

  return {
    ...extractiveSummarize(cleaned, title),
    provider: 'local',
    generatedAt: new Date(),
  };
};

/**
 * Retrieve top-K relevant chunks across one or more documents using hybrid cosine + keyword scoring.
 */
const retrieveRelevantChunks = async ({ query, documents, topK = 5 }) => {
  const queryLocalVec = computeLocalEmbedding(query);
  let queryCloudVec = null;
  let queryCloudProvider = null;

  const hasCloudChunks = documents.some(
    (d) => d.embeddingProvider === 'gemini' || d.embeddingProvider === 'openai'
  );
  if (hasCloudChunks) {
    const prov = resolveProviders().embedding;
    if (prov === 'gemini' || prov === 'openai') {
      const res = await generateEmbedding(query, prov);
      if (res.provider === prov) {
        queryCloudVec = res.embedding;
        queryCloudProvider = prov;
      }
    }
  }

  const scored = [];
  for (const doc of documents) {
    const chunks = doc.chunks && doc.chunks.length > 0
      ? doc.chunks
      : chunkText(doc.extractedText || '', 900, 150).map((t, i) => ({
          index: i,
          text: t,
          embedding: computeLocalEmbedding(t),
        }));

    for (const chunk of chunks) {
      let vecScore = 0;
      if (
        queryCloudVec &&
        doc.embeddingProvider === queryCloudProvider &&
        chunk.embedding?.length === queryCloudVec.length
      ) {
        vecScore = cosineSimilarity(queryCloudVec, chunk.embedding);
      } else if (chunk.embedding?.length === queryLocalVec.length) {
        vecScore = cosineSimilarity(queryLocalVec, chunk.embedding);
      } else {
        vecScore = cosineSimilarity(queryLocalVec, computeLocalEmbedding(chunk.text));
      }

      const kwScore = keywordOverlapScore(query, chunk.text);
      const exactPhraseBonus = chunk.text.toLowerCase().includes(query.toLowerCase().trim())
        ? 0.25
        : 0;

      const score = vecScore * 0.6 + kwScore * 0.4 + exactPhraseBonus;
      scored.push({
        documentId: doc._id,
        documentTitle: doc.title,
        chunkIndex: chunk.index,
        text: chunk.text,
        score: Number(score.toFixed(4)),
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
};

/**
 * Local grounded RAG answer builder when no cloud LLM API key is configured.
 */
const buildLocalRagAnswer = (question, retrieved) => {
  if (!retrieved.length) {
    return 'I could not find any extractable text in the selected document(s) to answer your question.';
  }

  const qLower = question.toLowerCase();

  // Summarize intent
  if (/\b(summarize|summary|overview|what is this (document|file) about|main points|key points)\b/.test(qLower)) {
    const combined = retrieved.map((r) => r.text).join('\n');
    const summary = extractiveSummarize(combined, retrieved[0].documentTitle);
    const bullets = summary.keyPoints.map((p) => `- ${p}`).join('\n');
    return `Based on the document content:\n\n${summary.medium}\n\n**Key Points:**\n${bullets}`;
  }

  // Deadline / date extraction intent
  if (/\b(deadline|deadlines|due date|dates|when|schedule|timeline)\b/.test(qLower)) {
    const dateRegex =
      /\b(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:,?\s+\d{4})?|deadline|due(?:\s+by|\s+date)?|by\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/i;
    const matchedSentences = [];
    for (const chunk of retrieved) {
      for (const s of splitSentences(chunk.text)) {
        if (dateRegex.test(s) && !matchedSentences.includes(s)) {
          matchedSentences.push(s);
        }
      }
    }
    if (matchedSentences.length > 0) {
      return `I found the following date/deadline references in the document:\n\n${matchedSentences
        .slice(0, 6)
        .map((s) => `- ${s}`)
        .join('\n')}`;
    }
  }

  // Simple language explanation intent
  if (/\b(simple|plain|eli5|explain|easy)\b/.test(qLower)) {
    const combined = retrieved.slice(0, 3).map((r) => r.text).join('\n');
    const summary = extractiveSummarize(combined, retrieved[0].documentTitle);
    return `In simple terms, this document covers:\n\n${summary.short}\n\nMain takeaways:\n${summary.keyPoints
      .slice(0, 4)
      .map((p) => `- ${p}`)
      .join('\n')}`;
  }

  // General extractive answer selecting best sentences from top chunks
  const candidateSentences = [];
  for (const r of retrieved) {
    for (const s of splitSentences(r.text)) {
      const overlap = keywordOverlapScore(question, s);
      const hasExact = s.toLowerCase().includes(qLower.trim()) ? 0.3 : 0;
      const score = overlap * 0.7 + r.score * 0.3 + hasExact;
      candidateSentences.push({ sentence: s, score, doc: r.documentTitle });
    }
  }

  candidateSentences.sort((a, b) => b.score - a.score);
  const top = [];
  const seen = new Set();
  for (const c of candidateSentences) {
    if (seen.has(c.sentence)) continue;
    seen.add(c.sentence);
    top.push(c);
    if (top.length >= 4) break;
  }

  if (top.length === 0 || (top[0].score < 0.06 && retrieved[0].score < 0.05)) {
    return `I couldn't find a strong direct match for "${question}" in the selected document(s). Here is the closest excerpt:\n\n> ${retrieved[0].text.slice(0, 450)}`;
  }

  const lines = top.map((t) => `- ${t.sentence}`).join('\n');
  return `Based on the most relevant sections of **${top[0].doc}**:\n\n${lines}`;
};

/**
 * RAG Chat with one or more documents.
 */
const chatWithDocuments = async ({ question, documents, history = [] }) => {
  const retrieved = await retrieveRelevantChunks({
    query: question,
    documents,
    topK: 5,
  });

  const citations = retrieved.map((r, idx) => ({
    id: idx + 1,
    documentId: r.documentId,
    documentTitle: r.documentTitle,
    chunkIndex: r.chunkIndex,
    excerpt: r.text.slice(0, 280) + (r.text.length > 280 ? '...' : ''),
    score: r.score,
  }));

  if (!retrieved.length) {
    return {
      answer:
        'The selected document(s) do not have any extracted text yet. Upload a text-based PDF, DOCX, TXT, XLSX, CSV, or run OCR on an image first.',
      citations: [],
      provider: 'local',
    };
  }

  const { llm } = resolveProviders();
  if (llm === 'gemini' || llm === 'openai') {
    const contextText = retrieved
      .map(
        (r, i) =>
          `[Source ${i + 1} | "${r.documentTitle}" | Chunk #${r.chunkIndex + 1}]\n${r.text}`
      )
      .join('\n\n');

    const recentHistory = Array.isArray(history)
      ? history
          .slice(-6)
          .map((m) => `${m.role === 'assistant' ? 'Assistant' : 'User'}: ${m.content}`)
          .join('\n')
      : '';

    const systemPrompt =
      'You are DocuVault AI Assistant. Answer the user question using ONLY the provided document source excerpts. Cite sources inline as [Source 1], [Source 2], etc. If the answer is not in the sources, state that clearly instead of guessing. Be concise, clear, and well-structured.';

    const userPrompt = `${
      recentHistory ? `Recent Conversation:\n${recentHistory}\n\n` : ''
    }Retrieved Document Excerpts:\n${contextText}\n\nUser Question: ${question}`;

    try {
      const answer =
        llm === 'gemini'
          ? await callGeminiText(userPrompt, systemPrompt)
          : await callOpenAIText(userPrompt, systemPrompt);
      if (answer) {
        return { answer, citations, provider: llm };
      }
    } catch (err) {
      if (!env.isTest) {
        console.warn(`LLM chat failed (${llm}), falling back to local RAG:`, err.message);
      }
    }
  }

  return {
    answer: buildLocalRagAnswer(question, retrieved),
    citations,
    provider: 'local',
  };
};

/**
 * Semantic ranking of accessible documents for a search query or target document.
 */
const semanticRankDocuments = async ({ query, documents, limit = 20 }) => {
  const queryLocal = computeLocalEmbedding(query);
  let queryCloud = null;
  let cloudProv = null;

  const hasCloud = documents.some(
    (d) => d.embeddingProvider === 'gemini' || d.embeddingProvider === 'openai'
  );
  if (hasCloud) {
    const pref = resolveProviders().embedding;
    if (pref === 'gemini' || pref === 'openai') {
      const res = await generateEmbedding(query, pref);
      if (res.provider === pref) {
        queryCloud = res.embedding;
        cloudProv = pref;
      }
    }
  }

  const results = documents
    .map((doc) => {
      const fullText = `${doc.title || ''} ${doc.description || ''} ${(doc.tags || []).join(' ')} ${(doc.extractedText || '').slice(0, 6000)}`;
      let bestChunkScore = 0;

      if (doc.chunks && doc.chunks.length > 0) {
        for (const chunk of doc.chunks) {
          let sim = 0;
          if (
            queryCloud &&
            doc.embeddingProvider === cloudProv &&
            chunk.embedding?.length === queryCloud.length
          ) {
            sim = cosineSimilarity(queryCloud, chunk.embedding);
          } else {
            sim = cosineSimilarity(queryLocal, computeLocalEmbedding(chunk.text));
          }
          if (sim > bestChunkScore) bestChunkScore = sim;
        }
      } else if (fullText.trim()) {
        bestChunkScore = cosineSimilarity(queryLocal, computeLocalEmbedding(fullText));
      }

      const kwScore = keywordOverlapScore(query, fullText);
      const titleMatch = (doc.title || '').toLowerCase().includes(query.toLowerCase()) ? 0.35 : 0;
      const combined = bestChunkScore * 0.55 + kwScore * 0.35 + titleMatch;

      return { doc, score: Number(combined.toFixed(4)) };
    })
    .filter((item) => item.score > 0.04)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return results;
};

module.exports = {
  getAiStatus,
  generateEmbedding,
  buildDocumentChunks,
  summarizeDocument,
  retrieveRelevantChunks,
  chatWithDocuments,
  semanticRankDocuments,
};
