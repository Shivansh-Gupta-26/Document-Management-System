import React, { useState, useEffect, useCallback } from 'react';
import { Link2, UserPlus, Trash2, Copy, Check, Globe } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Badge, Spinner } from '../common/UI';
import { sharesApi, getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { formatDateTime } from '../../utils/format';

export const ShareModal = ({ open, onClose, document: doc }) => {
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [permission, setPermission] = useState('read');
  const [linkHours, setLinkHours] = useState(24);
  const [shares, setShares] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  const loadShares = useCallback(async () => {
    if (!doc?._id) return;
    setLoading(true);
    try {
      const { data } = await sharesApi.forDocument(doc._id);
      setShares(data.shares || []);
    } catch {
      setShares([]);
    } finally {
      setLoading(false);
    }
  }, [doc?._id]);

  useEffect(() => {
    if (open) {
      setEmail('');
      loadShares();
    }
  }, [open, loadShares]);

  const handleShareUser = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      const { data } = await sharesApi.shareWithUser({
        documentId: doc._id,
        email: email.trim(),
        permission,
      });
      toast.success(data.message || 'Document shared!');
      setEmail('');
      loadShares();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not share document.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateLink = async () => {
    setSubmitting(true);
    try {
      const { data } = await sharesApi.createLink({
        documentId: doc._id,
        permission: 'read',
        expiresInHours: Number(linkHours),
      });
      toast.success('Expiring share link created!');
      if (data.share?.shareUrl) {
        navigator.clipboard.writeText(data.share.shareUrl).catch(() => {});
      }
      loadShares();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not create share link.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePermissionChange = async (shareId, nextPerm) => {
    try {
      await sharesApi.updatePermission(shareId, nextPerm);
      toast.success('Permission updated.');
      loadShares();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleRevoke = async (shareId) => {
    try {
      await sharesApi.revoke(shareId);
      toast.success('Access revoked.');
      loadShares();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const copyLink = (share) => {
    if (!share.shareUrl) return;
    navigator.clipboard.writeText(share.shareUrl);
    setCopiedId(share._id);
    toast.success('Share link copied to clipboard.');
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Share "${doc?.title || 'Document'}"`}
      subtitle="Grant read or edit access to registered users, or generate an expiring public link."
      maxWidth="max-w-lg"
    >
      <div className="space-y-5">
        {/* Share with user */}
        <form onSubmit={handleShareUser} className="space-y-2.5">
          <label className="label">Share with registered user</label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="colleague@example.com"
              className="input flex-1"
              required
            />
            <select
              value={permission}
              onChange={(e) => setPermission(e.target.value)}
              className="input sm:w-28"
            >
              <option value="read">Read-only</option>
              <option value="edit">Can edit</option>
            </select>
            <button type="submit" disabled={submitting} className="btn-primary shrink-0">
              <UserPlus className="w-4 h-4" /> Share
            </button>
          </div>
        </form>

        {/* Create expiring link */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
            <Globe className="w-4 h-4 text-brand-500" />
            <span>Create expiring link</span>
            <select
              value={linkHours}
              onChange={(e) => setLinkHours(e.target.value)}
              className="rounded-md border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
            >
              <option value={1}>1 hour</option>
              <option value={24}>24 hours</option>
              <option value={72}>3 days</option>
              <option value={168}>7 days</option>
              <option value={720}>30 days</option>
            </select>
          </div>
          <button
            type="button"
            onClick={handleCreateLink}
            disabled={submitting}
            className="btn-secondary text-xs py-1.5 px-3"
          >
            <Link2 className="w-3.5 h-3.5" /> Generate Link
          </button>
        </div>

        {/* Active shares */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
            People & Links With Access
          </h4>
          {loading ? (
            <div className="py-6 flex justify-center">
              <Spinner className="w-5 h-5 text-brand-600" />
            </div>
          ) : shares.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">
              Only you currently have access to this document.
            </p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {shares.map((s) => (
                <div
                  key={s._id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200/80 dark:border-slate-800"
                >
                  <div className="min-w-0 flex-1">
                    {s.isLinkShare ? (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Link2 className="w-3.5 h-3.5 text-brand-500 shrink-0" />
                        <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                          Public Link
                        </span>
                        {s.isExpired && <Badge variant="danger">Expired</Badge>}
                        <span className="text-[11px] text-slate-400">
                          · Expires {formatDateTime(s.expiresAt)}
                        </span>
                      </div>
                    ) : (
                      <div>
                        <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                          {s.sharedWith?.name || 'User'}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">{s.sharedWith?.email}</p>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {s.isLinkShare ? (
                      <button
                        onClick={() => copyLink(s)}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Copy link"
                      >
                        {copiedId === s._id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    ) : (
                      <select
                        value={s.permission}
                        onChange={(e) => handlePermissionChange(s._id, e.target.value)}
                        className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px]"
                      >
                        <option value="read">Read</option>
                        <option value="edit">Edit</option>
                      </select>
                    )}
                    <button
                      onClick={() => handleRevoke(s._id)}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                      title="Revoke access"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};
