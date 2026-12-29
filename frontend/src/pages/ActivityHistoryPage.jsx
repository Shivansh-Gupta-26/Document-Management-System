import React, { useState, useEffect, useCallback } from 'react';
import { Activity, ChevronLeft, ChevronRight } from 'lucide-react';
import { activityApi, getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import { Badge, EmptyState, Skeleton } from '../components/common/UI';
import { ACTION_LABELS, formatDateTime, relativeTime } from '../utils/format';

export const ActivityHistoryPage = () => {
  const { toast } = useToast();
  const [activities, setActivities] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [filterType, setFilterType] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await activityApi.list({
        targetType: filterType !== 'all' ? filterType : undefined,
        page,
        limit: 25,
      });
      setActivities(data.activities || []);
      setPagination(data.pagination || { page: 1, pages: 1, total: 0 });
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [filterType, page, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const badgeVariant = (type) => {
    if (type === 'ai') return 'purple';
    if (type === 'share') return 'brand';
    if (type === 'folder') return 'success';
    if (type === 'user') return 'warning';
    return 'default';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Activity History
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Complete audit trail of uploads, downloads, shares, folder changes, and AI queries.
          </p>
        </div>
        <select
          value={filterType}
          onChange={(e) => {
            setFilterType(e.target.value);
            setPage(1);
          }}
          className="input w-auto text-xs py-2"
        >
          <option value="all">All Activities</option>
          <option value="document">Documents</option>
          <option value="folder">Folders</option>
          <option value="share">Sharing</option>
          <option value="ai">AI Actions</option>
          <option value="user">Account</option>
        </select>
      </div>

      {loading ? (
        <Skeleton className="h-72 rounded-xl" />
      ) : activities.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Activity}
            title="No activity recorded"
            description="Actions you take across DocuVault will be logged here automatically."
          />
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {activities.map((a) => (
              <div
                key={a._id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {ACTION_LABELS[a.action] || a.action}
                    </span>
                    <Badge variant={badgeVariant(a.targetType)}>{a.targetType}</Badge>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {a.targetName && <strong className="font-medium text-slate-700 dark:text-slate-300">{a.targetName}</strong>}
                    {a.targetName && a.details ? ' — ' : ''}
                    {a.details}
                  </p>
                </div>
                <div className="text-left sm:text-right shrink-0">
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    {relativeTime(a.createdAt)}
                  </p>
                  <p className="text-[10px] text-slate-400">{formatDateTime(a.createdAt)}</p>
                </div>
              </div>
            ))}
          </div>

          {pagination.pages > 1 && (
            <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
              <span>
                Page {pagination.page} of {pagination.pages} ({pagination.total} entries)
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="btn-secondary p-1.5"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(pagination.pages, p + 1))}
                  disabled={page >= pagination.pages}
                  className="btn-secondary p-1.5"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
