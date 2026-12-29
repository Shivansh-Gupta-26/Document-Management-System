import React, { useState, useEffect, useRef } from 'react';
import { UploadCloud, X, FileText, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Spinner } from '../common/UI';
import { documentsApi, foldersApi, getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { formatBytes } from '../../utils/format';

const ACCEPTED = '.pdf,.docx,.doc,.txt,.xlsx,.csv,.png,.jpg,.jpeg';

export const UploadModal = ({ open, onClose, defaultFolderId = null, onUploaded }) => {
  const { toast } = useToast();
  const fileInputRef = useRef(null);

  const [files, setFiles] = useState([]);
  const [folders, setFolders] = useState([]);
  const [folderId, setFolderId] = useState(defaultFolderId || '');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!open) return;
    setFolderId(defaultFolderId || '');
    setFiles([]);
    setDescription('');
    setTags('');
    setProgress(0);
    foldersApi
      .list()
      .then(({ data }) => setFolders(data.folders || []))
      .catch(() => setFolders([]));
  }, [open, defaultFolderId]);

  const addFiles = (incoming) => {
    const arr = Array.from(incoming || []);
    if (!arr.length) return;
    setFiles((prev) => [...prev, ...arr].slice(0, 10));
  };

  const removeFile = (idx) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUpload = async () => {
    if (!files.length) {
      toast.warning('Please select at least one file to upload.');
      return;
    }

    const formData = new FormData();
    files.forEach((f) => formData.append('files', f));
    if (folderId) formData.append('folderId', folderId);
    if (description.trim()) formData.append('description', description.trim());
    if (tags.trim()) formData.append('tags', tags.trim());

    setUploading(true);
    setProgress(0);
    try {
      const { data } = await documentsApi.upload(formData, (evt) => {
        if (evt.total) {
          setProgress(Math.round((evt.loaded / evt.total) * 100));
        }
      });

      if (data.duplicates && data.duplicates.length > 0) {
        toast.warning(
          `Uploaded! Note: ${data.duplicates.length} file(s) match existing document content (duplicate hash detected).`,
          6000
        );
      } else {
        toast.success(data.message || 'Uploaded successfully!');
      }

      onUploaded?.(data.documents || []);
      onClose?.();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to upload file(s).'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={uploading ? undefined : onClose}
      title="Upload Documents"
      subtitle="Supports PDF, DOCX, DOC, TXT, XLSX, CSV, PNG, JPG, JPEG (up to 25 MB each)"
      maxWidth="max-w-xl"
      footer={
        <>
          <button onClick={onClose} disabled={uploading} className="btn-secondary">
            Cancel
          </button>
          <button onClick={handleUpload} disabled={uploading || !files.length} className="btn-primary">
            {uploading ? (
              <>
                <Spinner className="w-4 h-4" />
                Uploading {progress}%
              </>
            ) : (
              <>
                <UploadCloud className="w-4 h-4" />
                Upload {files.length > 0 ? `(${files.length})` : ''}
              </>
            )}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            addFiles(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition-all ${
            dragging
              ? 'border-brand-500 bg-brand-50/70 dark:bg-brand-500/10'
              : 'border-slate-300 dark:border-slate-700 hover:border-brand-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={ACCEPTED}
            className="hidden"
            onChange={(e) => addFiles(e.target.files)}
          />
          <div className="w-12 h-12 mx-auto rounded-2xl bg-brand-50 dark:bg-brand-500/15 text-brand-600 dark:text-brand-400 flex items-center justify-center mb-3">
            <UploadCloud className="w-6 h-6" />
          </div>
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
            Click to browse or drag & drop files here
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Text extraction, SHA-256 duplicate detection, and RAG indexing run automatically
          </p>
        </div>

        {/* Selected files */}
        {files.length > 0 && (
          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
            {files.map((f, idx) => (
              <div
                key={`${f.name}-${idx}`}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="w-4 h-4 text-brand-500 shrink-0" />
                  <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                    {f.name}
                  </span>
                  <span className="text-[11px] text-slate-400 shrink-0">{formatBytes(f.size)}</span>
                </div>
                {!uploading && (
                  <button
                    onClick={() => removeFile(idx)}
                    className="p-1 text-slate-400 hover:text-rose-500 rounded"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Metadata */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="label">Destination Folder</label>
            <select
              value={folderId}
              onChange={(e) => setFolderId(e.target.value)}
              className="input"
              disabled={uploading}
            >
              <option value="">Root (No Folder)</option>
              {folders.map((folder) => (
                <option key={folder._id} value={folder._id}>
                  {folder.path || folder.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Tags (comma separated)</label>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="e.g. report, finance, 2026"
              className="input"
              disabled={uploading}
            />
          </div>
        </div>

        <div>
          <label className="label">Description (optional)</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief note about these documents..."
            className="input resize-none"
            disabled={uploading}
          />
        </div>

        {uploading && (
          <div className="space-y-1.5">
            <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-brand-600 transition-all duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
              {progress < 100 ? (
                <>Uploading files...</>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  Extracting text & indexing for AI search...
                </>
              )}
            </p>
          </div>
        )}

        <div className="flex items-start gap-2 rounded-lg bg-amber-50/70 dark:bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>Scanned images (PNG/JPG) automatically run Tesseract OCR when enabled.</span>
        </div>
      </div>
    </Modal>
  );
};
