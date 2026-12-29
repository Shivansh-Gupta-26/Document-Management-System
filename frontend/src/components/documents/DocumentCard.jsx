import React from 'react';
import {
  Star,
  Download,
  Share2,
  Pencil,
  Trash2,
  Eye,
  Sparkles,
  RotateCcw,
  Folder,
  History,
} from 'lucide-react';
import { FileIcon } from '../common/FileIcon';
import { Badge } from '../common/UI';
import { formatBytes, relativeTime } from '../../utils/format';

export const DocumentCard = ({
  doc,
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
    <div className="card-hover p-4 flex flex-col gap-3 group relative">
      <div className="flex items-start justify-between gap-2">
        <button onClick={() => onPreview?.(doc)} className="flex items-center gap-3 min-w-0 text-left flex-1">
          <FileIcon category={doc.category} extension={doc.extension} size="md" />
          <div className="min-w-0 flex-1">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors">
              {doc.title}
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {doc.extension?.toUpperCase()} · {formatBytes(doc.size)}
            </p>
          </div>
        </button>

        {!isTrash && onToggleFavorite && (
          <button
            onClick={() => onToggleFavorite(doc)}
            className={`p-1.5 rounded-lg transition-colors ${
              doc.isFavorite
                ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-500/10'
                : 'text-slate-300 dark:text-slate-600 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title={doc.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          >
            <Star className={`w-4 h-4 ${doc.isFavorite ? 'fill-current' : ''}`} />
          </button>
        )}
      </div>

      {/* Meta badges */}
      <div className="flex flex-wrap items-center gap-1.5 min-h-[22px]">
        {doc.folder?.name && (
          <Badge variant="default">
            <Folder className="w-3 h-3" /> {doc.folder.name}
          </Badge>
        )}
        {doc.currentVersion > 1 && <Badge variant="brand">v{doc.currentVersion}</Badge>}
        {doc.summary?.generatedAt && (
          <Badge variant="purple">
            <Sparkles className="w-3 h-3" /> Summarized
          </Badge>
        )}
        {doc.isDuplicateOf && <Badge variant="warning">Duplicate</Badge>}
        {doc.tags?.slice(0, 2).map((t) => (
          <Badge key={t} variant="default">#{t}</Badge>
        ))}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between pt-2.5 border-t border-slate-100 dark:border-slate-800/80">
        <span className="text-[11px] text-slate-400">
          {relativeTime(isTrash ? doc.deletedAt : doc.lastModifiedAt || doc.updatedAt)}
        </span>

        <div className="flex items-center gap-0.5">
          {isTrash ? (
            <>
              <button
                onClick={() => onRestore?.(doc)}
                className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/10"
                title="Restore document"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onDelete?.(doc)}
                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                title="Permanently delete"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => onPreview?.(doc)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-brand-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Preview"
              >
                <Eye className="w-3.5 h-3.5" />
              </button>
              {onDownload && (
                <button
                  onClick={() => onDownload(doc)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Download"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
              )}
              {onVersions && (
                <button
                  onClick={() => onVersions(doc)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Versions"
                >
                  <History className="w-3.5 h-3.5" />
                </button>
              )}
              {onShare && (
                <button
                  onClick={() => onShare(doc)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-brand-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Share"
                >
                  <Share2 className="w-3.5 h-3.5" />
                </button>
              )}
              {onEdit && (
                <button
                  onClick={() => onEdit(doc)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Rename & Edit"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              )}
              {onDelete && (
                <button
                  onClick={() => onDelete(doc)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                  title="Move to trash"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
