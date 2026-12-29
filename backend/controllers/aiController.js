const Document = require('../models/Document');
const AppError = require('../utils/AppError');
const {
  getAiStatus,
  summarizeDocument,
  chatWithDocuments,
  semanticRankDocuments,
  buildDocumentChunks,
} = require('../services/aiService');
const { extractTextFromBuffer } = require('../services/extractionService');
const storageService = require('../services/storageService');
const { checkDocumentAccess, getAccessibleDocumentIds } = require('../services/accessService');
const { logActivity } = require('../services/activityService');

const status = async (req, res) => {
  res.json({
    success: true,
    ai: getAiStatus(),
  });
};

const summarize = async (req, res, next) => {
  try {
    const { regenerate = false } = req.body || {};
    const { document } = await checkDocumentAccess({
      documentId: req.params.id,
      user: req.user,
      requiredLevel: 'read',
    });

    // Return cached summary unless regenerate requested
    if (
      !regenerate &&
      document.summary &&
      document.summary.generatedAt &&
      (document.summary.short || document.summary.medium)
    ) {
      return res.json({
        success: true,
        cached: true,
        documentId: document._id,
        title: document.title,
        summary: document.summary,
      });
    }

    const summary = await summarizeDocument({
      title: document.title,
      text: document.extractedText || '',
    });

    document.summary = summary;
    await document.save();

    await logActivity({
      req,
      action: 'AI_SUMMARIZED',
      targetType: 'ai',
      targetId: document._id,
      targetName: document.title,
      details: `Generated summary using ${summary.provider}`,
    });

    res.json({
      success: true,
      cached: false,
      documentId: document._id,
      title: document.title,
      summary,
    });
  } catch (err) {
    next(err);
  }
};

const chat = async (req, res, next) => {
  try {
    const { question, documentId, documentIds, history = [] } = req.body || {};

    if (!question || typeof question !== 'string' || !question.trim()) {
      return next(new AppError('Please enter a question.', 400, 'VALIDATION_ERROR'));
    }
    if (question.trim().length > 2000) {
      return next(
        new AppError('Question must be 2000 characters or fewer.', 400, 'VALIDATION_ERROR')
      );
    }

    let docs = [];
    if (documentId && documentId !== 'all') {
      const { document } = await checkDocumentAccess({
        documentId,
        user: req.user,
        requiredLevel: 'read',
        selectChunks: true,
      });
      docs = [document];
    } else if (Array.isArray(documentIds) && documentIds.length > 0) {
      const uniqueIds = Array.from(new Set(documentIds.slice(0, 10)));
      for (const id of uniqueIds) {
        const { document } = await checkDocumentAccess({
          documentId: id,
          user: req.user,
          requiredLevel: 'read',
          selectChunks: true,
        });
        docs.push(document);
      }
    } else {
      const accessibleIds = await getAccessibleDocumentIds(req.user._id);
      docs = await Document.find({
        _id: { $in: accessibleIds },
        isDeleted: false,
      })
        .select('+chunks')
        .limit(20);
    }

    const result = await chatWithDocuments({
      question: question.trim(),
      documents: docs,
      history,
    });

    await logActivity({
      req,
      action: 'AI_CHAT_QUERY',
      targetType: 'ai',
      targetId: docs.length === 1 ? docs[0]._id : null,
      targetName: docs.length === 1 ? docs[0].title : `${docs.length} documents`,
      details: question.trim().slice(0, 120),
    });

    res.json({
      success: true,
      question: question.trim(),
      answer: result.answer,
      citations: result.citations,
      provider: result.provider,
      searchedDocuments: docs.length,
    });
  } catch (err) {
    next(err);
  }
};

const semanticSearch = async (req, res, next) => {
  try {
    const query = String(req.query.q || req.body?.query || '').trim().slice(0, 500);
    if (!query) {
      return res.json({ success: true, query: '', results: [] });
    }

    const accessibleIds = await getAccessibleDocumentIds(req.user._id);
    const docs = await Document.find({
      _id: { $in: accessibleIds },
      isDeleted: false,
    })
      .select('+chunks')
      .populate('folder', 'name color')
      .lean();

    const ranked = await semanticRankDocuments({
      query,
      documents: docs,
      limit: 20,
    });

    res.json({
      success: true,
      query,
      provider: getAiStatus().embeddingProvider,
      results: ranked.map(({ doc, score }) => {
        const { chunks, extractedText, ...safeDoc } = doc;
        const snippet = (extractedText || '').slice(0, 220);
        return {
          ...safeDoc,
          score,
          snippet: snippet ? `${snippet}${extractedText.length > 220 ? '...' : ''}` : '',
        };
      }),
    });
  } catch (err) {
    next(err);
  }
};

const relatedDocuments = async (req, res, next) => {
  try {
    const { document } = await checkDocumentAccess({
      documentId: req.params.id,
      user: req.user,
      requiredLevel: 'read',
    });

    const queryText = [
      document.title,
      document.description,
      ...(document.tags || []),
      (document.summary?.keywords || []).join(' '),
      (document.extractedText || '').slice(0, 1500),
    ]
      .filter(Boolean)
      .join(' ');

    if (!queryText.trim()) {
      return res.json({ success: true, related: [] });
    }

    const accessibleIds = await getAccessibleDocumentIds(req.user._id);
    const candidates = await Document.find({
      _id: { $in: accessibleIds, $ne: document._id },
      isDeleted: false,
    })
      .select('+chunks')
      .populate('folder', 'name color')
      .lean();

    const ranked = await semanticRankDocuments({
      query: queryText,
      documents: candidates,
      limit: 5,
    });

    res.json({
      success: true,
      related: ranked.map(({ doc, score }) => {
        const { chunks, extractedText, ...safeDoc } = doc;
        return { ...safeDoc, score };
      }),
    });
  } catch (err) {
    next(err);
  }
};

const runExtractionOcr = async (req, res, next) => {
  try {
    const { document } = await checkDocumentAccess({
      documentId: req.params.id,
      user: req.user,
      requiredLevel: 'edit',
    });

    const buffer = await storageService.getFileBuffer({
      storageKey: document.storageKey,
      storageProvider: document.storageProvider,
      storageUrl: document.storageUrl,
    });

    const extraction = await extractTextFromBuffer({
      buffer,
      extension: document.extension,
      originalName: document.originalName,
      forceOcr: true,
    });

    const { chunks, embeddingProvider } = await buildDocumentChunks(extraction.text);

    document.extractedText = extraction.text.slice(0, 150000);
    document.textExtractedAt = extraction.text ? new Date() : document.textExtractedAt;
    document.ocrUsed = extraction.ocrUsed;
    document.ocrStatus = extraction.ocrStatus;
    document.extractionNote = extraction.note;
    document.chunks = chunks;
    document.embeddingProvider = embeddingProvider;
    await document.save();

    await logActivity({
      req,
      action: 'AI_OCR_RUN',
      targetType: 'ai',
      targetId: document._id,
      targetName: document.title,
      details: extraction.note,
    });

    res.json({
      success: true,
      message: extraction.note || 'Extraction completed.',
      ocrUsed: document.ocrUsed,
      ocrStatus: document.ocrStatus,
      extractedLength: document.extractedText.length,
      preview: document.extractedText.slice(0, 600),
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  status,
  summarize,
  chat,
  semanticSearch,
  relatedDocuments,
  runExtractionOcr,
};
