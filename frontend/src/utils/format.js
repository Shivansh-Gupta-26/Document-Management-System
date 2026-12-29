export const formatBytes = (bytes = 0) => {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
};

export const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export const formatDateTime = (dateStr) => {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

export const relativeTime = (dateStr) => {
  if (!dateStr) return '—';
  const diff = Date.now() - new Date(dateStr).getTime();
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return 'Just now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d ago`;
  return formatDate(dateStr);
};

export const triggerBlobDownload = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || 'download';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const CATEGORY_META = {
  pdf: { label: 'PDF', color: '#EF4444', bg: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300' },
  document: { label: 'DOC', color: '#3B82F6', bg: 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300' },
  spreadsheet: { label: 'Sheet', color: '#10B981', bg: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' },
  text: { label: 'Text', color: '#64748B', bg: 'bg-slate-100 text-slate-700 dark:bg-slate-700/50 dark:text-slate-300' },
  image: { label: 'Image', color: '#8B5CF6', bg: 'bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300' },
  other: { label: 'File', color: '#6B7280', bg: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
};

export const ACTION_LABELS = {
  USER_REGISTERED: 'Account Created',
  USER_LOGIN: 'Signed In',
  USER_LOGOUT: 'Signed Out',
  PROFILE_UPDATED: 'Profile Updated',
  PASSWORD_CHANGED: 'Password Changed',
  DOCUMENT_UPLOADED: 'Uploaded Document',
  DOCUMENT_DOWNLOADED: 'Downloaded Document',
  DOCUMENT_PREVIEWED: 'Previewed Document',
  DOCUMENT_RENAMED: 'Renamed Document',
  DOCUMENT_UPDATED: 'Updated Metadata',
  DOCUMENT_MOVED: 'Moved Document',
  DOCUMENT_FAVORITED: 'Added Favorite',
  DOCUMENT_UNFAVORITED: 'Removed Favorite',
  DOCUMENT_DELETED: 'Moved to Trash',
  DOCUMENT_RESTORED: 'Restored Document',
  DOCUMENT_PERMANENTLY_DELETED: 'Permanently Deleted',
  DOCUMENT_SHARED: 'Shared Document',
  DOCUMENT_SHARE_UPDATED: 'Updated Share Permission',
  DOCUMENT_SHARE_REVOKED: 'Revoked Access',
  SHARE_LINK_CREATED: 'Created Share Link',
  SHARE_LINK_ACCESSED: 'Share Link Accessed',
  VERSION_UPLOADED: 'Uploaded New Version',
  VERSION_RESTORED: 'Restored Version',
  FOLDER_CREATED: 'Created Folder',
  FOLDER_RENAMED: 'Updated Folder',
  FOLDER_DELETED: 'Deleted Folder',
  AI_SUMMARIZED: 'AI Summarized',
  AI_CHAT_QUERY: 'AI Chat Query',
  AI_OCR_RUN: 'Ran OCR Extraction',
};
