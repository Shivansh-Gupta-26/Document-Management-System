import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatBytes,
  formatDate,
  formatDateTime,
  relativeTime,
  CATEGORY_META,
  ACTION_LABELS,
} from './format.js';

describe('frontend format utils', () => {
  it('formats byte sizes cleanly', () => {
    assert.equal(formatBytes(0), '0 B');
    assert.equal(formatBytes(-10), '0 B');
    assert.equal(formatBytes(500), '500 B');
    assert.equal(formatBytes(1024), '1.0 KB');
    assert.equal(formatBytes(1536), '1.5 KB');
    assert.equal(formatBytes(1024 * 1024 * 4), '4.0 MB');
  });

  it('handles missing dates gracefully', () => {
    assert.equal(formatDate(null), '—');
    assert.equal(formatDateTime(''), '—');
    assert.equal(relativeTime(undefined), '—');
  });

  it('formats recent timestamps into relative strings', () => {
    const now = Date.now();
    assert.equal(relativeTime(new Date(now - 5 * 1000).toISOString()), 'Just now');
    assert.equal(relativeTime(new Date(now - 5 * 60 * 1000).toISOString()), '5m ago');
    assert.equal(relativeTime(new Date(now - 3 * 3600 * 1000).toISOString()), '3h ago');
    assert.equal(relativeTime(new Date(now - 2 * 86400 * 1000).toISOString()), '2d ago');
    const oldDate = new Date('2024-01-15T12:00:00Z').toISOString();
    assert.equal(relativeTime(oldDate), formatDate(oldDate));
  });

  it('defines metadata for core document categories and activity labels', () => {
    for (const cat of ['pdf', 'document', 'spreadsheet', 'text', 'image', 'other']) {
      assert.ok(CATEGORY_META[cat]?.label);
      assert.ok(CATEGORY_META[cat]?.color);
    }
    assert.equal(ACTION_LABELS.DOCUMENT_UPLOADED, 'Uploaded Document');
    assert.equal(ACTION_LABELS.SHARE_LINK_CREATED, 'Created Share Link');
    assert.equal(ACTION_LABELS.AI_SUMMARIZED, 'AI Summarized');
  });
});
