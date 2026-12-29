import React, { useState, useEffect, useCallback } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import {
  LayoutGrid,
  List,
  Search,
  Upload,
  Sparkles,
  Copy,
  Files,
  ArrowUpDown,
} from 'lucide-react';
import { documentsApi, aiApi, getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import { DocumentCard } from '../components/documents/DocumentCard';
import { DocumentTable } from '../components/documents/DocumentTable';
import { EditMetadataModal } from '../components/documents/EditMetadataModal';
import { ShareModal } from '../components/documents/ShareModal';
import { VersionHistoryModal } from '../components/documents/VersionHistoryModal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState, Skeleton, Badge } from '../components/common/UI';
import { formatBytes, triggerBlobDownload } from '../utils/format';

export const AllDocumentsPage = () => {
  const { toast } = useToast();
  const { refreshTick, triggerRefresh, openUploadModal, openPreview } = useOutletContext();
  const [searchParams, setSearchParams] = useSearchParams();

  const [documents, setDocuments] = useState([]);
  const [duplicateGroups, setDuplicateGroups] = useState([]);
  const [loading, setLoading] = useState(true);

  const [view, setView] = useState(() => localStorage.getItem('docuvault_view') || 'grid');
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [semanticMode, setSemanticMode] = useState(searchParams.get('semantic') === '1');
  const [showDuplicates, setShowDuplicates] = useState(searchParams.get('duplicates') === '1');
  const [category, setCategory] = useState('all');
  const [sortBy, setSortBy] = useState('updatedAt');
  const [sortOrder, setSortOrder] = useState('desc');

  const [editDoc, setEditDoc] = useState(null);
  const [shareDoc, setShareDoc] = useState(null);
  const [versionDoc, setVersionDoc] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const toggleView = (next) => {
    setView(next);
    localStorage.setItem('docuvault_view', next);
  };

  const fetchDocs = useCallback(async () => {
    setLoading(true);
    try {
      if (showDuplicates) {
        const { data } = await documentsApi.duplicates();
        setDuplicateGroups(data.duplicateGroups || []);
      } else if (semanticMode && search.trim()) {
        const { data } = await aiApi.semanticSearch(search.trim());
        setDocuments(data.results || []);
      } else {
        const { data } = await documentsApi.list({
          search: search.trim() || undefined,
          category: category !== 'all' ? category : undefined,
          sortBy,
          sortOrder,
          limit: 100,
        });
        setDocuments(data.documents || []);
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, semanticMode, showDuplicates, category, sortBy, sortOrder, toast]);

  useEffect(() => {
    const t = setTimeout(fetchDocs, 200);
    return () => clearTimeout(t);
  }, [fetchDocs, refreshTick]);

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
      toast.success(data.message);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await documentsApi.softDelete(deleteTarget._id);
      toast.success('Moved document to Trash.');
      setDeleteTarget(null);
      fetchDocs();
      triggerRefresh();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            All Documents
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {showDuplicates
              ? 'Exact content matches detected via SHA-256 hash.'
              : `${documents.length} document(s) in your workspace.`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              const next = !showDuplicates;
              setShowDuplicates(next);
              if (next) setSearchParams({ duplicates: '1' });
              else setSearchParams({});
            }}
            className={`text-xs ${showDuplicates ? 'btn-primary' : 'btn-secondary'}`}
          >
            <Copy className="w-3.5 h-3.5" /> Duplicates
          </button>
          <button onClick={() => openUploadModal(null)} className="btn-primary text-xs sm:text-sm">
            <Upload className="w-4 h-4" /> Upload
          </button>
        </div>
      </div>

      {/* Filters toolbar */}
      {!showDuplicates && (
        <div className="card p-3.5 flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={semanticMode ? 'Search by meaning with AI...' : 'Filter by name, tag, or content...'}
              className="input pl-9 pr-20 py-2"
            />
            <button
              type="button"
              onClick={() => setSemanticMode((s) => !s)}
              className={`absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 rounded-md text-[11px] font-medium flex items-center gap-1 transition-colors ${
                semanticMode
                  ? 'bg-brand-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Sparkles className="w-3 h-3" /> Semantic
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="input py-2 w-auto text-xs"
            >
              <option value="all">All Types</option>
              <option value="pdf">PDF</option>
              <option value="document">DOC / DOCX</option>
              <option value="spreadsheet">XLSX / CSV</option>
              <option value="text">TXT</option>
              <option value="image">Images</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="input py-2 w-auto text-xs"
            >
              <option value="updatedAt">Last Modified</option>
              <option value="createdAt">Date Uploaded</option>
              <option value="name">Name</option>
              <option value="size">File Size</option>
            </select>

            <button
              onClick={() => setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
              className="btn-secondary py-2 px-2.5 text-xs"
              title={`Sort ${sortOrder === 'asc' ? 'ascending' : 'descending'}`}
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
            </button>

            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5">
              <button
                onClick={() => toggleView('grid')}
                className={`p-1.5 rounded-md ${
                  view === 'grid'
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                    : 'text-slate-400'
                }`}
                title="Grid view"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => toggleView('list')}
                className={`p-1.5 rounded-md ${
                  view === 'list'
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                    : 'text-slate-400'
                }`}
                title="List view"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-36 rounded-xl" />
          ))}
        </div>
      ) : showDuplicates ? (
        duplicateGroups.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={Copy}
              title="No duplicates found"
              description="All active documents in your vault have unique SHA-256 content hashes."
            />
          </div>
        ) : (
          <div className="space-y-4">
            {duplicateGroups.map((g) => (
              <div key={g.hash} className="card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="warning">{g.count} Identical Copies</Badge>
                    <span className="text-xs text-slate-500">
                      Potential savings: {formatBytes(g.wastedBytes)}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400 truncate max-w-xs">
                    SHA-256: {g.hash.slice(0, 18)}...
                  </span>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {g.documents.map((d) => (
                    <div key={d._id} className="py-2.5 flex items-center justify-between gap-3">
                      <button
                        onClick={() => openPreview(d)}
                        className="text-sm font-medium text-slate-900 dark:text-slate-100 hover:text-brand-600 truncate"
                      >
                        {d.title}
                      </button>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs text-slate-400">{formatBytes(d.size)}</span>
                        <button
                          onClick={() => setDeleteTarget(d)}
                          className="btn-secondary text-xs py-1 px-2.5 text-rose-600"
                        >
                          Move to Trash
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )
      ) : documents.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Files}
            title="No documents found"
            description={
              search
                ? `No documents matched "${search}". Try adjusting your filters or switching to semantic search.`
                : 'Upload your first document to start building your vault.'
            }
            action={
              <button onClick={() => openUploadModal(null)} className="btn-primary text-xs">
                <Upload className="w-3.5 h-3.5" /> Upload Document
              </button>
            }
          />
        </div>
      ) : view === 'grid' ? (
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
              onVersions={setVersionDoc}
              onDelete={setDeleteTarget}
            />
          ))}
        </div>
      ) : (
        <DocumentTable
          documents={documents}
          onPreview={openPreview}
          onDownload={handleDownload}
          onToggleFavorite={handleFavorite}
          onEdit={setEditDoc}
          onShare={setShareDoc}
          onVersions={setVersionDoc}
          onDelete={setDeleteTarget}
        />
      )}

      <EditMetadataModal
        open={Boolean(editDoc)}
        onClose={() => setEditDoc(null)}
        document={editDoc}
        onSaved={() => {
          fetchDocs();
          triggerRefresh();
        }}
      />

      <ShareModal
        open={Boolean(shareDoc)}
        onClose={() => setShareDoc(null)}
        document={shareDoc}
      />

      <VersionHistoryModal
        open={Boolean(versionDoc)}
        onClose={() => setVersionDoc(null)}
        document={versionDoc}
        onRestored={() => {
          fetchDocs();
          triggerRefresh();
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Move to Trash?"
        message={`"${deleteTarget?.title}" will be moved to Trash. You can restore it anytime later.`}
        confirmText="Move to Trash"
        danger
      />
    </div>
  );
};
