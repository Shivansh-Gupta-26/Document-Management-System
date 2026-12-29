import React, { useState, useEffect, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Folder,
  FolderPlus,
  ChevronRight,
  Home,
  Search,
  Pencil,
  Trash2,
  Upload,
} from 'lucide-react';
import { foldersApi, documentsApi, getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import { FolderModal } from '../components/folders/FolderModal';
import { DocumentCard } from '../components/documents/DocumentCard';
import { EditMetadataModal } from '../components/documents/EditMetadataModal';
import { ShareModal } from '../components/documents/ShareModal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState, Skeleton } from '../components/common/UI';
import { triggerBlobDownload } from '../utils/format';

export const FoldersPage = () => {
  const { toast } = useToast();
  const { refreshTick, triggerRefresh, openUploadModal, openPreview } = useOutletContext();

  const [currentFolderId, setCurrentFolderId] = useState(null);
  const [breadcrumbs, setBreadcrumbs] = useState([]);
  const [folders, setFolders] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState(null);
  const [deleteFolderTarget, setDeleteFolderTarget] = useState(null);
  const [editDoc, setEditDoc] = useState(null);
  const [shareDoc, setShareDoc] = useState(null);
  const [deleteDocTarget, setDeleteDocTarget] = useState(null);

  const loadView = useCallback(async () => {
    setLoading(true);
    try {
      if (search.trim()) {
        const { data } = await foldersApi.list({ search: search.trim() });
        setFolders(data.folders || []);
        setDocuments([]);
        setBreadcrumbs([]);
      } else if (currentFolderId) {
        const { data } = await foldersApi.get(currentFolderId);
        setFolders(data.subfolders || []);
        setDocuments(data.documents || []);
        setBreadcrumbs(data.breadcrumbs || []);
      } else {
        const [fRes, dRes] = await Promise.all([
          foldersApi.list({ parentId: 'root' }),
          documentsApi.list({ folderId: 'root', limit: 100 }),
        ]);
        setFolders(fRes.data.folders || []);
        setDocuments(dRes.data.documents || []);
        setBreadcrumbs([]);
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [currentFolderId, search, toast]);

  useEffect(() => {
    const t = setTimeout(loadView, 150);
    return () => clearTimeout(t);
  }, [loadView, refreshTick]);

  const confirmDeleteFolder = async () => {
    if (!deleteFolderTarget) return;
    try {
      await foldersApi.remove(deleteFolderTarget._id, true);
      toast.success('Folder deleted. Contained files were moved to Root.');
      setDeleteFolderTarget(null);
      loadView();
      triggerRefresh();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const confirmDeleteDoc = async () => {
    if (!deleteDocTarget) return;
    try {
      await documentsApi.softDelete(deleteDocTarget._id);
      toast.success('Moved document to Trash.');
      setDeleteDocTarget(null);
      loadView();
      triggerRefresh();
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

  const handleFavorite = async (doc) => {
    try {
      const { data } = await documentsApi.toggleFavorite(doc._id);
      setDocuments((prev) =>
        prev.map((d) => (d._id === doc._id ? { ...d, isFavorite: data.isFavorite } : d))
      );
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            My Folders
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Organize documents into private nested folders.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => openUploadModal(currentFolderId)}
            className="btn-secondary text-xs sm:text-sm"
          >
            <Upload className="w-4 h-4" /> Upload Here
          </button>
          <button
            onClick={() => {
              setEditingFolder(null);
              setFolderModalOpen(true);
            }}
            className="btn-primary text-xs sm:text-sm"
          >
            <FolderPlus className="w-4 h-4" /> New Folder
          </button>
        </div>
      </div>

      {/* Breadcrumbs & Search */}
      <div className="card p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <nav className="flex items-center flex-wrap gap-1 text-xs font-medium">
          <button
            onClick={() => {
              setSearch('');
              setCurrentFolderId(null);
            }}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 ${
              !currentFolderId ? 'text-brand-600 dark:text-brand-400' : 'text-slate-500'
            }`}
          >
            <Home className="w-3.5 h-3.5" /> Root
          </button>
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={crumb._id}>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              <button
                onClick={() => setCurrentFolderId(crumb._id)}
                className={`px-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 ${
                  idx === breadcrumbs.length - 1
                    ? 'text-brand-600 dark:text-brand-400 font-semibold'
                    : 'text-slate-500'
                }`}
              >
                {crumb.name}
              </button>
            </React.Fragment>
          ))}
        </nav>

        <div className="relative sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search folders..."
            className="input pl-9 py-1.5 text-xs"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
      ) : (
        <>
          {/* Folders Grid */}
          {folders.length > 0 && (
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                Folders ({folders.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {folders.map((folder) => (
                  <div
                    key={folder._id}
                    className="card-hover p-3.5 flex items-center justify-between gap-2 group"
                  >
                    <button
                      onClick={() => {
                        setSearch('');
                        setCurrentFolderId(folder._id);
                      }}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left"
                    >
                      <div
                        className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${folder.color || '#4F46E5'}1F` }}
                      >
                        <Folder
                          className="w-5 h-5"
                          style={{ color: folder.color || '#4F46E5' }}
                          fill={`${folder.color || '#4F46E5'}33`}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {folder.name}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {folder.documentCount !== undefined
                            ? `${folder.documentCount} item(s)`
                            : folder.path}
                        </p>
                      </div>
                    </button>
                    <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => {
                          setEditingFolder(folder);
                          setFolderModalOpen(true);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Rename folder"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setDeleteFolderTarget(folder)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                        title="Delete folder"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Documents inside folder */}
          {!search.trim() && (
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3 mt-4">
                Files ({documents.length})
              </h2>
              {documents.length === 0 && folders.length === 0 ? (
                <div className="card">
                  <EmptyState
                    icon={Folder}
                    title="This folder is empty"
                    description="Create a nested folder or upload documents directly into this location."
                    action={
                      <button
                        onClick={() => openUploadModal(currentFolderId)}
                        className="btn-primary text-xs"
                      >
                        <Upload className="w-3.5 h-3.5" /> Upload Files
                      </button>
                    }
                  />
                </div>
              ) : documents.length === 0 ? (
                <p className="text-xs text-slate-400 py-4">No files directly inside this folder.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {documents.map((doc) => (
                    <DocumentCard
                      key={doc._id}
                      doc={doc}
                      onPreview={openPreview}
                      onDownload={handleDownload}
                      onToggleFavorite={handleFavorite}
                      onEdit={setEditDoc}
                      onShare={setShareDoc}
                      onDelete={setDeleteDocTarget}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {search.trim() && folders.length === 0 && (
            <div className="card">
              <EmptyState icon={Folder} title="No matching folders" description={`No folders matched "${search}".`} />
            </div>
          )}
        </>
      )}

      <FolderModal
        open={folderModalOpen}
        onClose={() => setFolderModalOpen(false)}
        folder={editingFolder}
        parentFolderId={currentFolderId}
        onSaved={() => {
          loadView();
          triggerRefresh();
        }}
      />

      <EditMetadataModal
        open={Boolean(editDoc)}
        onClose={() => setEditDoc(null)}
        document={editDoc}
        onSaved={() => {
          loadView();
          triggerRefresh();
        }}
      />

      <ShareModal open={Boolean(shareDoc)} onClose={() => setShareDoc(null)} document={shareDoc} />

      <ConfirmDialog
        open={Boolean(deleteFolderTarget)}
        onClose={() => setDeleteFolderTarget(null)}
        onConfirm={confirmDeleteFolder}
        title="Delete Folder?"
        message={`"${deleteFolderTarget?.name}" and its nested subfolders will be deleted. Contained documents will be moved safely back to Root.`}
        confirmText="Delete Folder"
        danger
      />

      <ConfirmDialog
        open={Boolean(deleteDocTarget)}
        onClose={() => setDeleteDocTarget(null)}
        onConfirm={confirmDeleteDoc}
        title="Move to Trash?"
        message={`"${deleteDocTarget?.title}" will be moved to Trash.`}
        confirmText="Move to Trash"
        danger
      />
    </div>
  );
};
