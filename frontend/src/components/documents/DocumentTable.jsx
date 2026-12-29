import React from 'react';
import {
  Star,
  Download,
  Share2,
  Pencil,
  Trash2,
  Eye,
  RotateCcw,
  History,
  Folder,
} from 'lucide-react';
import { FileIcon } from '../common/FileIcon';
import { Badge } from '../common/UI';
import { formatBytes, formatDate } from '../../utils/format';

export const DocumentTable = ({
  documents,
  onPreview,
  onDownload,
  onToggleFavorite,
  onEdit,
  onShare,
  onVersions,
  onDelete,
  onRestore,
  isTrash = false,
}) => {
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <th className="py-3 px-4">Name</th>
              <th className="py-3 px-4 hidden md:table-cell">Folder</th>
              <th className="py-3 px-4 hidden sm:table-cell">Type</th>
              <th className="py-3 px-4 hidden sm:table-cell">Size</th>
              <th className="py-3 px-4 hidden lg:table-cell">
                {isTrash ? 'Deleted' : 'Modified'}
              </th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
            {documents.map((doc) => (
              <tr
                key={doc._id}
                className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
              >
                <td className="py-3 px-4">
                  <div className="flex items-center gap-3 min-w-0">
                    {!isTrash && onToggleFavorite && (
                      <button
                        onClick={() => onToggleFavorite(doc)}
                        className={`shrink-0 ${
                          doc.isFavorite
                            ? 'text-amber-500'
                            : 'text-slate-300 dark:text-slate-600 hover:text-amber-500'
                        }`}
                      >
                        <Star className={`w-4 h-4 ${doc.isFavorite ? 'fill-current' : ''}`} />
                      </button>
                    )}
                    <FileIcon category={doc.category} extension={doc.extension} size="sm" />
                    <button
                      onClick={() => onPreview?.(doc)}
                      className="text-left min-w-0 flex-1"
                    >
                      <p className="font-medium text-slate-900 dark:text-slate-100 truncate max-w-[260px] hover:text-brand-600 dark:hover:text-brand-400">
                        {doc.title}
                      </p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        {doc.currentVersion > 1 && (
                          <span className="text-[10px] text-brand-600 dark:text-brand-400 font-medium">
                            v{doc.currentVersion}
                          </span>
                        )}
                        {doc.isDuplicateOf && <Badge variant="warning">Duplicate</Badge>}
                      </div>
                    </button>
                  </div>
                </td>
                <td className="py-3 px-4 hidden md:table-cell text-xs text-slate-500 dark:text-slate-400">
                  {doc.folder?.name ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Folder className="w-3.5 h-3.5" /> {doc.folder.name}
                    </span>
                  ) : (
                    'Root'
                  )}
                </td>
                <td className="py-3 px-4 hidden sm:table-cell">
                  <Badge>{doc.extension?.replace('.', '').toUpperCase() || 'FILE'}</Badge>
                </td>
                <td className="py-3 px-4 hidden sm:table-cell text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {formatBytes(doc.size)}
                </td>
                <td className="py-3 px-4 hidden lg:table-cell text-xs text-slate-500 dark:text-slate-400">
                  {formatDate(isTrash ? doc.deletedAt : doc.lastModifiedAt || doc.updatedAt)}
                </td>
                <td className="py-3 px-4">
                  <div className="flex items-center justify-end gap-0.5">
                    {isTrash ? (
                      <>
                        <button
                          onClick={() => onRestore?.(doc)}
                          className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/10"
                          title="Restore"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => onDelete?.(doc)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                          title="Delete permanently"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => onPreview?.(doc)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-brand-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="Preview"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {onDownload && (
                          <button
                            onClick={() => onDownload(doc)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Download"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                        )}
                        {onVersions && (
                          <button
                            onClick={() => onVersions(doc)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Versions"
                          >
                            <History className="w-4 h-4" />
                          </button>
                        )}
                        {onShare && (
                          <button
                            onClick={() => onShare(doc)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-brand-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Share"
                          >
                            <Share2 className="w-4 h-4" />
                          </button>
                        )}
                        {onEdit && (
                          <button
                            onClick={() => onEdit(doc)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Edit"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        )}
                        {onDelete && (
                          <button
                            onClick={() => onDelete(doc)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                            title="Move to trash"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
