const env = require('../config/env');
const { normalizeWhitespace } = require('../utils/textUtils');

let tesseractModule = null;

const runOcrOnImageBuffer = async (buffer) => {
  if (!env.enableOcr) {
    return { text: '', status: 'skipped', note: 'OCR is disabled by server configuration.' };
  }
  try {
    if (!tesseractModule) {
      tesseractModule = require('tesseract.js');
    }
    const result = await tesseractModule.recognize(buffer, env.ocrLang, {
      logger: () => {},
    });
    const text = normalizeWhitespace(result?.data?.text || '');
    return {
      text,
      status: text ? 'completed' : 'completed',
      note: text
        ? `OCR completed (${Math.round(result?.data?.confidence || 0)}% confidence).`
        : 'OCR completed, but no readable text was detected in this image.',
    };
  } catch (err) {
    return {
      text: '',
      status: 'failed',
      note: `OCR failed: ${err.message}`,
    };
  }
};

/**
 * Extract readable text from an uploaded file buffer.
 * Supports: .txt, .pdf, .docx, .doc, .xlsx, .csv, .png, .jpg, .jpeg
 */
const extractTextFromBuffer = async ({ buffer, extension, originalName = '', forceOcr = false }) => {
  const ext = (extension || '').toLowerCase();

  try {
    // Plain text
    if (ext === '.txt') {
      const text = normalizeWhitespace(buffer.toString('utf8'));
      return {
        text,
        ocrUsed: false,
        ocrStatus: 'none',
        note: text ? 'Extracted plain text.' : 'Text file is empty.',
      };
    }

    // CSV / Excel spreadsheets
    if (ext === '.csv' || ext === '.xlsx') {
      const xlsx = require('xlsx');
      const workbook =
        ext === '.csv'
          ? xlsx.read(buffer.toString('utf8'), { type: 'string' })
          : xlsx.read(buffer, { type: 'buffer' });

      const sheetTexts = [];
      for (const sheetName of workbook.SheetNames) {
        const sheet = workbook.Sheets[sheetName];
        const csv = xlsx.utils.sheet_to_csv(sheet, { blankrows: false });
        if (csv && csv.trim()) {
          sheetTexts.push(`--- Sheet: ${sheetName} ---\n${csv.trim()}`);
        }
      }
      const text = normalizeWhitespace(sheetTexts.join('\n\n'));
      return {
        text,
        ocrUsed: false,
        ocrStatus: 'none',
        note: `Extracted ${workbook.SheetNames.length} sheet(s).`,
      };
    }

    // DOCX
    if (ext === '.docx') {
      const mammoth = require('mammoth');
      const result = await mammoth.extractRawText({ buffer });
      const text = normalizeWhitespace(result.value || '');
      return {
        text,
        ocrUsed: false,
        ocrStatus: 'none',
        note: text ? 'Extracted text from DOCX.' : 'No text found in DOCX.',
      };
    }

    // Legacy DOC (best-effort readable ASCII extraction)
    if (ext === '.doc') {
      let text = '';
      try {
        const mammoth = require('mammoth');
        const result = await mammoth.extractRawText({ buffer });
        text = normalizeWhitespace(result.value || '');
      } catch {
        // Fallback: pull printable ASCII sequences from binary .doc
        const raw = buffer.toString('latin1');
        const matches = raw.match(/[A-Za-z0-9 ,.;:'"()\-?!\n]{12,}/g) || [];
        text = normalizeWhitespace(matches.join('\n'));
      }
      return {
        text: text.slice(0, 100000),
        ocrUsed: false,
        ocrStatus: 'none',
        note: text
          ? 'Extracted text from legacy DOC (best effort).'
          : 'Legacy .doc file contained no readable text. Converting to .docx is recommended.',
      };
    }

    // PDF
    if (ext === '.pdf') {
      const pdfParse = require('pdf-parse');
      const parsed = await pdfParse(buffer);
      const text = normalizeWhitespace(parsed.text || '');

      if (text.length >= 30 && !forceOcr) {
        return {
          text,
          ocrUsed: false,
          ocrStatus: 'none',
          note: `Extracted text from ${parsed.numpages || 1} PDF page(s).`,
        };
      }

      // Scanned PDF detection note (direct PDF-to-image rasterization requires native poppler/canvas)
      return {
        text,
        ocrUsed: false,
        ocrStatus: text.length < 30 ? 'skipped' : 'none',
        note:
          text.length < 30
            ? 'This PDF appears to be scanned or image-based with minimal embedded text. Upload page images (PNG/JPG) to run OCR directly via Tesseract.'
            : `Extracted text from ${parsed.numpages || 1} PDF page(s).`,
      };
    }

    // Images (PNG, JPG, JPEG) -> OCR
    if (ext === '.png' || ext === '.jpg' || ext === '.jpeg') {
      if (process.env.NODE_ENV === 'test' && !forceOcr) {
        return {
          text: '',
          ocrUsed: false,
          ocrStatus: 'skipped',
          note: 'OCR skipped automatically during automated test uploads (trigger via OCR endpoint to run).',
        };
      }
      const ocrResult = await runOcrOnImageBuffer(buffer);
      return {
        text: ocrResult.text,
        ocrUsed: ocrResult.status === 'completed',
        ocrStatus: ocrResult.status,
        note: ocrResult.note,
      };
    }

    return {
      text: '',
      ocrUsed: false,
      ocrStatus: 'none',
      note: `No text extractor configured for ${originalName || ext}.`,
    };
  } catch (err) {
    return {
      text: '',
      ocrUsed: false,
      ocrStatus: 'failed',
      note: `Text extraction failed: ${err.message}`,
    };
  }
};

module.exports = { extractTextFromBuffer, runOcrOnImageBuffer };
