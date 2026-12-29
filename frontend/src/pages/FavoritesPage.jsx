import React, { useState, useEffect, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Star } from 'lucide-react';
import { documentsApi, getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import { DocumentCard } from '../components/documents/DocumentCard';
import { ShareModal } from '../components/documents/ShareModal';
import { EditMetadataModal } from '../components/documents/EditMetadataModal';
import { EmptyState, Skeleton } from '../components/common/UI';
import { triggerBlobDownload } from '../utils/format';

export const FavoritesPage = () => {
  const { toast } = useToast();
  const { refreshTick, openPreview } = useOutletContext();

  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editDoc, setEditDoc] = useState(null);
  const [shareDoc, setShareDoc] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await documentsApi.list({ favorite: 'true', limit: 100 });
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

  const handleToggleFavorite = async (doc) => {
    try {
      await documentsApi.toggleFavorite(doc._id);
      setDocuments((prev) => prev.filter((d) => d._id !== doc._id));
      toast.info('Removed from favorites.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDownload = async (doc) => {
    try {
      const res = await documentsApi.downloadBlob(doc._id);
      triggerBlobDownload(res.data, doc.title);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Favorites
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Quick access to your starred documents.
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-36 rounded-xl" />
          ))}
        </div>
      ) : documents.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Star}
            title="No favorite documents"
            description="Click the star icon on any document to keep it pinned here."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {documents.map((doc) => (
            <DocumentCard
              key={doc._id}
              doc={doc}
              onPreview={openPreview}
              onDownload={handleDownload}
              onToggleFavorite={handleToggleFavorite}
              onEdit={setEditDoc}
              onShare={setShareDoc}
            />
          ))}
        </div>
      )}

      <EditMetadataModal open={Boolean(editDoc)} onClose={() => setEditDoc(null)} document={editDoc} onSaved={load} />
      <ShareModal open={Boolean(shareDoc)} onClose={() => setShareDoc(null)} document={shareDoc} />
    </div>
  );
};
