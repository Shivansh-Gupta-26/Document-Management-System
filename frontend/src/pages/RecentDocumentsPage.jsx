import React, { useState, useEffect, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Clock } from 'lucide-react';
import { documentsApi, getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import { DocumentTable } from '../components/documents/DocumentTable';
import { ShareModal } from '../components/documents/ShareModal';
import { EditMetadataModal } from '../components/documents/EditMetadataModal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState, Skeleton } from '../components/common/UI';
import { triggerBlobDownload } from '../utils/format';

export const RecentDocumentsPage = () => {
  const { toast } = useToast();
  const { refreshTick, triggerRefresh, openPreview } = useOutletContext();

  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editDoc, setEditDoc] = useState(null);
  const [shareDoc, setShareDoc] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await documentsApi.list({ sortBy: 'accessed', sortOrder: 'desc', limit: 30 });
      setDocuments(data.documents || []);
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

  const handleFavorite = async (doc) => {
    try {
      const { data } = await documentsApi.toggleFavorite(doc._id);
      setDocuments((prev) => prev.map((d) => (d._id === doc._id ? { ...d, isFavorite: data.isFavorite } : d)));
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Recent Documents
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Documents you have recently opened or uploaded.
        </p>
      </div>

      {loading ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : documents.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Clock}
            title="No recent documents"
            description="Your recently viewed and uploaded files will appear here."
          />
        </div>
      ) : (
        <DocumentTable
          documents={documents}
          onPreview={openPreview}
          onDownload={handleDownload}
          onToggleFavorite={handleFavorite}
          onEdit={setEditDoc}
          onShare={setShareDoc}
          onDelete={setDeleteTarget}
        />
      )}

      <EditMetadataModal open={Boolean(editDoc)} onClose={() => setEditDoc(null)} document={editDoc} onSaved={load} />
      <ShareModal open={Boolean(shareDoc)} onClose={() => setShareDoc(null)} document={shareDoc} />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          await documentsApi.softDelete(deleteTarget._id);
          toast.success('Moved to Trash.');
          setDeleteTarget(null);
          load();
          triggerRefresh();
        }}
        title="Move to Trash?"
        message={`"${deleteTarget?.title}" will be moved to Trash.`}
        confirmText="Move to Trash"
        danger
      />
    </div>
  );
};
