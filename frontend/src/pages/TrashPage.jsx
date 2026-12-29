import React, { useState, useEffect, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { documentsApi, getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import { DocumentTable } from '../components/documents/DocumentTable';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState, Skeleton } from '../components/common/UI';

export const TrashPage = () => {
  const { toast } = useToast();
  const { refreshTick, triggerRefresh, openPreview } = useOutletContext();

  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [emptyConfirmOpen, setEmptyConfirmOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await documentsApi.list({ trash: 'true', limit: 100 });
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

  const handleRestore = async (doc) => {
    try {
      await documentsApi.restore(doc._id);
      toast.success(`Restored "${doc.title}".`);
      load();
      triggerRefresh();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handlePermanentDelete = async () => {
    if (!deleteTarget) return;
    try {
      await documentsApi.permanentDelete(deleteTarget._id);
      toast.success('Document permanently deleted.');
      setDeleteTarget(null);
      load();
      triggerRefresh();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleEmptyTrash = async () => {
    try {
      const { data } = await documentsApi.emptyTrash();
      toast.success(data.message);
      setEmptyConfirmOpen(false);
      load();
      triggerRefresh();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Trash</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Restore deleted files or permanently remove them to free storage.
          </p>
        </div>
        {documents.length > 0 && (
          <button onClick={() => setEmptyConfirmOpen(true)} className="btn-danger text-xs sm:text-sm">
            <Trash2 className="w-4 h-4" /> Empty Trash
          </button>
        )}
      </div>

      {loading ? (
        <Skeleton className="h-56 rounded-xl" />
      ) : documents.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Trash2}
            title="Trash is empty"
            description="Deleted documents will stay here until you restore or permanently delete them."
          />
        </div>
      ) : (
        <DocumentTable
          documents={documents}
          isTrash
          onPreview={openPreview}
          onRestore={handleRestore}
          onDelete={setDeleteTarget}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handlePermanentDelete}
        title="Permanently Delete Document?"
        message={`"${deleteTarget?.title}" and all of its version history will be permanently deleted. This cannot be undone.`}
        confirmText="Delete Permanently"
        danger
      />

      <ConfirmDialog
        open={emptyConfirmOpen}
        onClose={() => setEmptyConfirmOpen(false)}
        onConfirm={handleEmptyTrash}
        title="Empty Trash?"
        message={`All ${documents.length} document(s) in Trash will be permanently deleted. This cannot be undone.`}
        confirmText="Empty Trash"
        danger
      />
    </div>
  );
};
