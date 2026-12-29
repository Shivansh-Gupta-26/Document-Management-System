import React, { useState, useEffect, useCallback, useRef } from 'react';
import { History, Upload, Download, RotateCcw } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Badge, Spinner } from '../common/UI';
import { documentsApi, getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { formatBytes, formatDateTime, triggerBlobDownload } from '../../utils/format';

export const VersionHistoryModal = ({ open, onClose, document: doc, onRestored }) => {
  const { toast } = useToast();
  const inputRef = useRef(null);

  const [versions, setVersions] = useState([]);
  const [currentVersion, setCurrentVersion] = useState(doc?.currentVersion || 1);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [note, setNote] = useState('');

  const loadVersions = useCallback(async () => {
    if (!doc?._id) return;
    setLoading(true);
    try {
      const { data } = await documentsApi.versions(doc._id);
      setVersions(data.versions || []);
      setCurrentVersion(data.currentVersion || 1);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [doc?._id, toast]);

  useEffect(() => {
    if (open) {
      setNote('');
      loadVersions();
    }
  }, [open, loadVersions]);

  const handleUploadVersion = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    if (note.trim()) fd.append('changeNote', note.trim());

    setUploading(true);
    try {
      const { data } = await documentsApi.uploadVersion(doc._id, fd);
      toast.success(data.message || 'New version uploaded!');
      setNote('');
      loadVersions();
      onRestored?.();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDownload = async (v) => {
    try {
      const res = await documentsApi.downloadVersionBlob(doc._id, v._id);
      triggerBlobDownload(res.data, `v${v.versionNumber}-${doc.title}`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleRestore = async (v) => {
    try {
      const { data } = await documentsApi.restoreVersion(doc._id, v._id);
      toast.success(data.message || 'Version restored!');
      loadVersions();
      onRestored?.();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const canEdit = doc?.accessLevel !== 'read';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Version History"
      subtitle={doc?.title}
      maxWidth="max-w-lg"
    >
      <div className="space-y-4">
        {canEdit && (
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 space-y-2.5">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional change note (e.g. Updated figures)"
              className="input text-xs"
            />
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.docx,.doc,.txt,.xlsx,.csv,.png,.jpg,.jpeg"
              className="hidden"
              onChange={handleUploadVersion}
            />
            <button
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className="btn-primary w-full text-xs"
            >
              {uploading ? <Spinner className="w-3.5 h-3.5" /> : <Upload className="w-3.5 h-3.5" />}
              {uploading ? 'Uploading new version...' : 'Upload New Version'}
            </button>
          </div>
        )}

        {loading ? (
          <div className="py-10 flex justify-center">
            <Spinner className="w-5 h-5 text-brand-600" />
          </div>
        ) : versions.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-500">
            <History className="w-6 h-6 mx-auto mb-2 text-slate-400" />
            No versions recorded.
          </div>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {versions.map((v) => {
              const isCurrent = v.versionNumber === currentVersion;
              return (
                <div
                  key={v._id}
                  className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        Version {v.versionNumber}
                      </span>
                      {isCurrent && <Badge variant="brand">Current</Badge>}
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                      {v.changeNote || v.originalName}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {formatBytes(v.size)} · {v.uploadedBy?.name || 'User'} · {formatDateTime(v.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => handleDownload(v)}
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Download this version"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    {!isCurrent && canEdit && (
                      <button
                        onClick={() => handleRestore(v)}
                        className="p-1.5 rounded-lg text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-500/15"
                        title="Restore this version"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
};
