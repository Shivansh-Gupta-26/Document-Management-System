import React, { useState, useEffect, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Share2, Download, Eye, Link2, Trash2, Copy } from 'lucide-react';
import { sharesApi, documentsApi, getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import { FileIcon } from '../components/common/FileIcon';
import { Badge, EmptyState, Skeleton } from '../components/common/UI';
import { formatBytes, formatDateTime, triggerBlobDownload } from '../utils/format';

export const SharedDocumentsPage = () => {
  const { toast } = useToast();
  const { refreshTick, openPreview } = useOutletContext();

  const [tab, setTab] = useState('with-me'); // with-me | by-me
  const [withMe, setWithMe] = useState([]);
  const [byMe, setByMe] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [inRes, outRes] = await Promise.all([sharesApi.withMe(), sharesApi.byMe()]);
      setWithMe(inRes.data.shares || []);
      setByMe(outRes.data.shares || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load, refreshTick]);

  const handleDownload = async (doc) => {
    try {
      const res = await documentsApi.downloadBlob(doc._id);
      triggerBlobDownload(res.data, doc.title);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleRevoke = async (shareId) => {
    try {
      await sharesApi.revoke(shareId);
      toast.success('Access revoked.');
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Shared Documents
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Manage documents shared with you, collaborators, and expiring public links.
        </p>
      </div>

      {/* Tabs */}
      <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1">
        <button
          onClick={() => setTab('with-me')}
          className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors ${
            tab === 'with-me'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          Shared With Me ({withMe.length})
        </button>
        <button
          onClick={() => setTab('by-me')}
          className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors ${
            tab === 'by-me'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          Shared By Me ({byMe.length})
        </button>
      </div>

      {loading ? (
        <Skeleton className="h-56 rounded-xl" />
      ) : tab === 'with-me' ? (
        withMe.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={Share2}
              title="Nothing shared with you yet"
              description="When teammates share documents with your email, they will show up here."
            />
          </div>
        ) : (
          <div className="card divide-y divide-slate-100 dark:divide-slate-800">
            {withMe.map((s) => (
              <div key={s._id} className="p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <FileIcon category={s.document.category} extension={s.document.extension} size="md" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {s.document.title}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Shared by {s.sharedBy?.name || 'User'} · {formatBytes(s.document.size)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant={s.permission === 'edit' ? 'brand' : 'default'}>
                    {s.permission === 'edit' ? 'Can Edit' : 'Read-only'}
                  </Badge>
                  <button
                    onClick={() => openPreview(s.document)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    title="Preview"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDownload(s.document)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    title="Download"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : byMe.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Link2}
            title="You haven't shared anything yet"
            description="Open any document and click Share to invite collaborators or generate an expiring link."
          />
        </div>
      ) : (
        <div className="card divide-y divide-slate-100 dark:divide-slate-800">
          {byMe.map((s) => (
            <div key={s._id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <FileIcon category={s.document.category} extension={s.document.extension} size="md" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {s.document.title}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {s.isLinkShare
                      ? `Public link · Expires ${formatDateTime(s.expiresAt)} · ${s.accessCount} views`
                      : `With ${s.sharedWith?.name} (${s.sharedWith?.email})`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Badge variant={s.isExpired ? 'danger' : s.isLinkShare ? 'purple' : 'brand'}>
                  {s.isExpired ? 'Expired' : s.isLinkShare ? 'Link' : s.permission}
                </Badge>
                {s.isLinkShare && s.shareUrl && (
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(s.shareUrl);
                      toast.success('Copied share link!');
                    }}
                    className="btn-secondary text-xs py-1 px-2.5"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </button>
                )}
                <button
                  onClick={() => handleRevoke(s._id)}
                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                  title="Revoke"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
