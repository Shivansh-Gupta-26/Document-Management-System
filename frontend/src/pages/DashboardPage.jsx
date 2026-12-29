import React, { useState, useEffect, useCallback } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  Files,
  FolderKanban,
  HardDrive,
  Star,
  Upload,
  Sparkles,
  ArrowRight,
  Clock,
  Share2,
  Copy,
  Activity,
} from 'lucide-react';
import { dashboardApi, getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { FileIcon } from '../components/common/FileIcon';
import { Skeleton, Badge, EmptyState } from '../components/common/UI';
import { formatBytes, relativeTime, CATEGORY_META, ACTION_LABELS } from '../utils/format';

export const DashboardPage = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const { refreshTick, openUploadModal, openPreview } = useOutletContext();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await dashboardApi.stats();
      setData(res.data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load dashboard metrics.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard, refreshTick]);

  const stats = data?.stats || {};
  const distribution = data?.typeDistribution || [];
  const totalForChart = distribution.reduce((acc, d) => acc + d.count, 0) || 1;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Welcome back, {user?.name?.split(' ')[0] || 'there'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Here&apos;s what&apos;s happening in your document vault today.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link to="/ai-assistant" className="btn-secondary text-xs sm:text-sm">
            <Sparkles className="w-4 h-4 text-brand-500" /> AI Assistant
          </Link>
          <button onClick={() => openUploadModal(null)} className="btn-primary text-xs sm:text-sm">
            <Upload className="w-4 h-4" /> Upload Document
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total Documents
              </span>
              <div className="w-8 h-8 rounded-lg bg-brand-50 dark:bg-brand-500/15 text-brand-600 dark:text-brand-400 flex items-center justify-center">
                <Files className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-3 tabular-nums">
              {stats.totalDocuments ?? 0}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              {stats.sharedWithMeCount || 0} shared with you
            </p>
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total Folders
              </span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <FolderKanban className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-3 tabular-nums">
              {stats.totalFolders ?? 0}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">Private folder hierarchy</p>
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Storage Used
              </span>
              <div className="w-8 h-8 rounded-lg bg-violet-50 dark:bg-violet-500/15 text-violet-600 dark:text-violet-400 flex items-center justify-center">
                <HardDrive className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-3 tabular-nums">
              {formatBytes(stats.storageUsed || 0)}
            </p>
            <div className="mt-2 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-violet-500 transition-all"
                style={{ width: `${Math.max(stats.storagePercent || 0, stats.storageUsed > 0 ? 3 : 0)}%` }}
              />
            </div>
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Favorites
              </span>
              <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Star className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-3 tabular-nums">
              {stats.favoriteCount ?? 0}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              {stats.duplicateGroups > 0
                ? `${stats.duplicateGroups} duplicate group(s) detected`
                : 'No duplicates detected'}
            </p>
          </div>
        </div>
      )}

      {/* Main grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent documents */}
        <div className="lg:col-span-2 card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-slate-400" /> Recent Documents
            </h2>
            <Link
              to="/documents"
              className="text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline inline-flex items-center gap-1"
            >
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-14" />
              ))}
            </div>
          ) : !data?.recentDocuments?.length ? (
            <EmptyState
              icon={Files}
              title="No documents yet"
              description="Upload your first PDF, DOCX, spreadsheet, or image to get started with DocuVault."
              action={
                <button onClick={() => openUploadModal(null)} className="btn-primary text-xs">
                  <Upload className="w-3.5 h-3.5" /> Upload Document
                </button>
              }
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.recentDocuments.map((doc) => (
                <button
                  key={doc._id}
                  onClick={() => openPreview(doc)}
                  className="w-full py-3 flex items-center gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 -mx-2 rounded-lg transition-colors"
                >
                  <FileIcon category={doc.category} extension={doc.extension} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {doc.title}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {doc.folder?.name || 'Root'} · {formatBytes(doc.size)} · {relativeTime(doc.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {doc.summary?.generatedAt && <Badge variant="purple">AI</Badge>}
                    {doc.isFavorite && <Star className="w-3.5 h-3.5 text-amber-500 fill-current" />}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Document Type Distribution */}
        <div className="card p-5 flex flex-col">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
            Document Distribution
          </h2>

          {loading ? (
            <Skeleton className="h-44" />
          ) : distribution.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-400 py-8">
              Upload files to see distribution
            </div>
          ) : (
            <div className="space-y-3.5">
              {/* Stacked bar */}
              <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                {distribution.map((d) => {
                  const meta = CATEGORY_META[d.category] || CATEGORY_META.other;
                  const pct = (d.count / totalForChart) * 100;
                  return (
                    <div
                      key={d.category}
                      style={{ width: `${pct}%`, backgroundColor: meta.color }}
                      title={`${meta.label}: ${d.count}`}
                      className="transition-all duration-300"
                    />
                  );
                })}
              </div>

              <div className="space-y-2.5 pt-1">
                {distribution.map((d) => {
                  const meta = CATEGORY_META[d.category] || CATEGORY_META.other;
                  const pct = Math.round((d.count / totalForChart) * 100);
                  return (
                    <div key={d.category} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: meta.color }}
                        />
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {meta.label}
                        </span>
                      </div>
                      <span className="text-slate-500 tabular-nums">
                        {d.count} ({pct}%) · {formatBytes(d.size)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {data?.system?.ai && (
            <div className="mt-auto pt-5 border-t border-slate-100 dark:border-slate-800/80">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-brand-500" /> AI Engine
                </span>
                <Badge variant={data.system.ai.mode === 'cloud-llm' ? 'success' : 'brand'}>
                  {data.system.ai.provider}
                </Badge>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom 3 columns: Recently Modified, Favorites, Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
            Recently Modified
          </h2>
          {!data?.recentlyModified?.length ? (
            <p className="text-xs text-slate-400 py-6 text-center">No modified files yet.</p>
          ) : (
            <div className="space-y-2.5">
              {data.recentlyModified.slice(0, 5).map((doc) => (
                <button
                  key={doc._id}
                  onClick={() => openPreview(doc)}
                  className="w-full flex items-center gap-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 p-1.5 -mx-1.5 rounded-lg"
                >
                  <FileIcon category={doc.category} extension={doc.extension} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                      {doc.title}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {relativeTime(doc.lastModifiedAt || doc.updatedAt)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Favorites</h2>
            <Link to="/favorites" className="text-xs text-brand-600 dark:text-brand-400 hover:underline">
              See all
            </Link>
          </div>
          {!data?.favoriteDocuments?.length ? (
            <p className="text-xs text-slate-400 py-6 text-center">Star important files to pin them here.</p>
          ) : (
            <div className="space-y-2.5">
              {data.favoriteDocuments.slice(0, 5).map((doc) => (
                <button
                  key={doc._id}
                  onClick={() => openPreview(doc)}
                  className="w-full flex items-center gap-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 p-1.5 -mx-1.5 rounded-lg"
                >
                  <FileIcon category={doc.category} extension={doc.extension} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                      {doc.title}
                    </p>
                    <p className="text-[11px] text-slate-400">{formatBytes(doc.size)}</p>
                  </div>
                  <Star className="w-3.5 h-3.5 text-amber-500 fill-current shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-slate-400" /> Recent Activity
            </h2>
            <Link to="/activity" className="text-xs text-brand-600 dark:text-brand-400 hover:underline">
              Full log
            </Link>
          </div>
          {!data?.recentActivities?.length ? (
            <p className="text-xs text-slate-400 py-6 text-center">No recent activity.</p>
          ) : (
            <div className="space-y-2.5">
              {data.recentActivities.slice(0, 5).map((a) => (
                <div key={a._id} className="flex items-start justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {ACTION_LABELS[a.action] || a.action}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {a.targetName || a.details}
                    </p>
                  </div>
                  <span className="text-[10px] text-slate-400 shrink-0">
                    {relativeTime(a.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick duplicate alert */}
      {stats.duplicateGroups > 0 && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm text-amber-800 dark:text-amber-300">
            <Copy className="w-4 h-4 shrink-0" />
            <span>
              <strong>{stats.duplicateGroups}</strong> duplicate file group(s) detected by SHA-256 content hash.
            </span>
          </div>
          <Link to="/documents?duplicates=1" className="btn-secondary text-xs py-1.5 px-3">
            Review Duplicates
          </Link>
        </div>
      )}
    </div>
  );
};
