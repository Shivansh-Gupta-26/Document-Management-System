import React, { useState, useEffect } from 'react';
import {
  Download,
  Sparkles,
  Share2,
  History,
  FileText,
  RefreshCw,
  ScanText,
  Tag,
  Copy,
  Check,
  ExternalLink,
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { FileIcon } from '../common/FileIcon';
import { Badge, Spinner } from '../common/UI';
import { ShareModal } from './ShareModal';
import { VersionHistoryModal } from './VersionHistoryModal';
import { documentsApi, aiApi, getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { formatBytes, formatDateTime, triggerBlobDownload } from '../../utils/format';

export const DocumentPreviewModal = ({ document: docProp, open, onClose, onUpdated }) => {
  const { toast } = useToast();
  const [doc, setDoc] = useState(docProp);
  const [activeTab, setActiveTab] = useState('preview'); // preview | summary | text | details
  const [blobUrl, setBlobUrl] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [textContent, setTextContent] = useState('');

  const [summary, setSummary] = useState(docProp?.summary || null);
  const [summaryLength, setSummaryLength] = useState('medium');
  const [summarizing, setSummarizing] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const [shareOpen, setShareOpen] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);

  useEffect(() => {
    if (!open || !docProp?._id) return;
    let revoked = false;
    let currentUrl = null;

    const load = async () => {
      setPreviewLoading(true);
      try {
        const { data } = await documentsApi.get(docProp._id);
        const fullDoc = data.document;
        setDoc(fullDoc);
        setSummary(fullDoc.summary?.generatedAt ? fullDoc.summary : null);
        setTextContent(fullDoc.extractedText || '');

        if (!fullDoc.isDeleted && (fullDoc.category === 'pdf' || fullDoc.category === 'image' || fullDoc.category === 'text')) {
          const blobRes = await documentsApi.previewBlob(fullDoc._id);
          if (!revoked) {
            if (fullDoc.category === 'text') {
              const t = await blobRes.data.text();
              setTextContent(t);
            } else {
              currentUrl = URL.createObjectURL(blobRes.data);
              setBlobUrl(currentUrl);
            }
          }
        }
      } catch (err) {
        toast.error(getErrorMessage(err, 'Failed to load document preview.'));
      } finally {
        if (!revoked) setPreviewLoading(false);
      }
    };

    load();
    return () => {
      revoked = true;
      if (currentUrl) URL.revokeObjectURL(currentUrl);
      setBlobUrl(null);
    };
  }, [open, docProp?._id, toast]);

  const handleDownload = async () => {
    try {
      const res = await documentsApi.downloadBlob(doc._id);
      triggerBlobDownload(res.data, doc.title);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Download failed.'));
    }
  };

  const handleSummarize = async (regenerate = false) => {
    setSummarizing(true);
    try {
      const { data } = await aiApi.summarize(doc._id, regenerate);
      setSummary(data.summary);
      toast.success(data.cached ? 'Loaded saved summary.' : 'Summary generated!');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate summary.'));
    } finally {
      setSummarizing(false);
    }
  };

  const handleRunOcr = async () => {
    setOcrLoading(true);
    try {
      const { data } = await aiApi.runOcr(doc._id);
      toast.success(data.message || 'Text extraction completed.');
      const fresh = await documentsApi.get(doc._id);
      setDoc(fresh.data.document);
      setTextContent(fresh.data.document.extractedText || '');
    } catch (err) {
      toast.error(getErrorMessage(err, 'OCR extraction failed.'));
    } finally {
      setOcrLoading(false);
    }
  };

  const handleCopyText = () => {
    navigator.clipboard.writeText(textContent || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (!doc) return null;

  const canShare = doc.isOwner !== false;

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        maxWidth="max-w-4xl"
        title={
          <div className="flex items-center gap-3 pr-6">
            <FileIcon category={doc.category} extension={doc.extension} size="sm" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="truncate">{doc.title}</span>
                <Badge variant="brand">v{doc.currentVersion || 1}</Badge>
                {doc.ocrUsed && <Badge variant="purple">OCR</Badge>}
              </div>
              <p className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                {doc.extension?.toUpperCase()} · {formatBytes(doc.size)} · Modified {formatDateTime(doc.lastModifiedAt || doc.updatedAt)}
              </p>
            </div>
          </div>
        }
        footer={
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {!doc.isDeleted && (
                <>
                  <button onClick={() => setVersionsOpen(true)} className="btn-secondary text-xs py-1.5 px-3">
                    <History className="w-3.5 h-3.5" /> Versions
                  </button>
                  {canShare && (
                    <button onClick={() => setShareOpen(true)} className="btn-secondary text-xs py-1.5 px-3">
                      <Share2 className="w-3.5 h-3.5" /> Share
                    </button>
                  )}
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              {!doc.isDeleted && (
                <button onClick={handleDownload} className="btn-primary text-xs py-1.5 px-3.5">
                  <Download className="w-3.5 h-3.5" /> Download
                </button>
              )}
              <button onClick={onClose} className="btn-secondary text-xs py-1.5 px-3">
                Close
              </button>
            </div>
          </div>
        }
      >
        {/* Tabs */}
        <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800 -mx-5 px-5 mb-4">
          {[
            { id: 'preview', label: 'Preview', icon: ExternalLink },
            { id: 'summary', label: 'AI Summary', icon: Sparkles },
            { id: 'text', label: 'Extracted Text', icon: FileText },
            { id: 'details', label: 'Details', icon: Tag },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  if (tab.id === 'summary' && !summary && !summarizing) handleSummarize(false);
                }}
                className={`flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? 'border-brand-600 text-brand-700 dark:text-brand-400'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Preview Tab */}
        {activeTab === 'preview' && (
          <div className="min-h-[380px]">
            {previewLoading ? (
              <div className="flex flex-col items-center justify-center py-24 text-slate-400 gap-2">
                <Spinner className="w-6 h-6 text-brand-600" />
                <span className="text-xs">Loading secure preview...</span>
              </div>
            ) : doc.category === 'pdf' && blobUrl ? (
              <iframe
                src={blobUrl}
                title={doc.title}
                className="w-full h-[500px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white"
              />
            ) : doc.category === 'image' && blobUrl ? (
              <div className="flex items-center justify-center bg-slate-100 dark:bg-slate-800/60 rounded-xl p-4 min-h-[360px]">
                <img
                  src={blobUrl}
                  alt={doc.title}
                  className="max-h-[480px] rounded-lg object-contain shadow-sm"
                />
              </div>
            ) : textContent ? (
              <pre className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs sm:text-[13px] text-slate-800 dark:text-slate-200 whitespace-pre-wrap font-mono max-h-[460px] overflow-y-auto leading-relaxed">
                {textContent}
              </pre>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <FileIcon category={doc.category} extension={doc.extension} size="lg" className="mb-3" />
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  No inline preview available
                </p>
                <p className="text-xs text-slate-500 mt-1 max-w-sm">
                  {doc.extractionNote || 'Download this file to view it with your native application.'}
                </p>
                {!doc.isDeleted && (
                  <button onClick={handleDownload} className="btn-primary mt-4 text-xs">
                    <Download className="w-3.5 h-3.5" /> Download File
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* AI Summary Tab */}
        {activeTab === 'summary' && (
          <div className="space-y-4 min-h-[320px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
                {['short', 'medium', 'detailed'].map((len) => (
                  <button
                    key={len}
                    onClick={() => setSummaryLength(len)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
                      summaryLength === len
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    {len}
                  </button>
                ))}
              </div>
              <button
                onClick={() => handleSummarize(true)}
                disabled={summarizing}
                className="btn-secondary text-xs py-1.5 px-3"
              >
                {summarizing ? <Spinner className="w-3.5 h-3.5" /> : <RefreshCw className="w-3.5 h-3.5" />}
                Regenerate
              </button>
            </div>

            {summarizing ? (
              <div className="flex flex-col items-center justify-center py-16 text-slate-500 gap-2">
                <Spinner className="w-6 h-6 text-brand-600" />
                <span className="text-xs">Analyzing document content...</span>
              </div>
            ) : summary ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-brand-200/70 dark:border-brand-800/60 bg-brand-50/40 dark:bg-brand-500/10 p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-brand-700 dark:text-brand-300 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" /> {summaryLength.toUpperCase()} Summary
                    </span>
                    <Badge variant="brand">{summary.provider || 'local'}</Badge>
                  </div>
                  <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                    {summary[summaryLength] || summary.medium || summary.short}
                  </p>
                </div>

                {summary.keyPoints?.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                      Key Takeaways
                    </h4>
                    <ul className="space-y-1.5">
                      {summary.keyPoints.map((pt, idx) => (
                        <li
                          key={idx}
                          className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 flex items-start gap-2"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-brand-500 mt-1.5 shrink-0" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {summary.keywords?.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                      Keywords
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {summary.keywords.map((kw) => (
                        <Badge key={kw} variant="default">
                          #{kw}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-12">
                <button onClick={() => handleSummarize(false)} className="btn-primary">
                  <Sparkles className="w-4 h-4" /> Generate AI Summary
                </button>
              </div>
            )}
          </div>
        )}

        {/* Extracted Text / OCR Tab */}
        {activeTab === 'text' && (
          <div className="space-y-3 min-h-[320px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {doc.extractionNote || `${textContent.length} characters extracted`}
              </p>
              <div className="flex items-center gap-2">
                {textContent && (
                  <button onClick={handleCopyText} className="btn-secondary text-xs py-1.5 px-3">
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                )}
                {!doc.isDeleted && doc.accessLevel !== 'read' && (
                  <button
                    onClick={handleRunOcr}
                    disabled={ocrLoading}
                    className="btn-secondary text-xs py-1.5 px-3"
                  >
                    {ocrLoading ? <Spinner className="w-3.5 h-3.5" /> : <ScanText className="w-3.5 h-3.5" />}
                    Re-run Extraction / OCR
                  </button>
                )}
              </div>
            </div>
            {textContent ? (
              <pre className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap font-mono max-h-[420px] overflow-y-auto leading-relaxed">
                {textContent}
              </pre>
            ) : (
              <div className="py-16 text-center text-xs text-slate-500">
                No text extracted yet. Click &quot;Re-run Extraction / OCR&quot; for supported documents and images.
              </div>
            )}
          </div>
        )}

        {/* Details Tab */}
        {activeTab === 'details' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            {[
              ['Original Filename', doc.originalName],
              ['Type', `${doc.category?.toUpperCase()} (${doc.extension})`],
              ['MIME Type', doc.mimeType],
              ['Size', formatBytes(doc.size)],
              ['Folder', doc.folder?.name || 'Root'],
              ['Current Version', `v${doc.currentVersion || 1}`],
              ['Storage Provider', doc.storageProvider],
              ['OCR Status', doc.ocrStatus || 'none'],
              ['Owner', doc.owner?.name || 'You'],
              ['Created', formatDateTime(doc.createdAt)],
            ].map(([label, val]) => (
              <div key={label} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</p>
                <p className="text-xs font-medium text-slate-900 dark:text-slate-100 mt-0.5 break-all">
                  {val || '—'}
                </p>
              </div>
            ))}
            <div className="sm:col-span-2 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">SHA-256 Hash</p>
              <p className="text-xs font-mono text-slate-800 dark:text-slate-200 mt-0.5 break-all">
                {doc.sha256Hash}
              </p>
            </div>
            {doc.description && (
              <div className="sm:col-span-2 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Description</p>
                <p className="text-xs text-slate-800 dark:text-slate-200 mt-0.5">{doc.description}</p>
              </div>
            )}
            {doc.tags?.length > 0 && (
              <div className="sm:col-span-2 flex flex-wrap gap-1.5">
                {doc.tags.map((t) => (
                  <Badge key={t} variant="brand">#{t}</Badge>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      <ShareModal open={shareOpen} onClose={() => setShareOpen(false)} document={doc} />
      <VersionHistoryModal
        open={versionsOpen}
        onClose={() => setVersionsOpen(false)}
        document={doc}
        onRestored={() => {
          onUpdated?.();
          onClose?.();
        }}
      />
    </>
  );
};
