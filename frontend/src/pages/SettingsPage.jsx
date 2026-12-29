import React, { useState, useEffect } from 'react';
import { Sun, Moon, Monitor, Sparkles, Database, ShieldCheck, Save } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authApi, aiApi, getErrorMessage } from '../api/client';
import { Badge } from '../components/common/UI';

export const SettingsPage = () => {
  const { theme, setTheme } = useTheme();
  const { user, updateUserState } = useAuth();
  const { toast } = useToast();

  const [defaultView, setDefaultView] = useState(user?.preferences?.defaultView || 'grid');
  const [aiSummaryLength, setAiSummaryLength] = useState(user?.preferences?.aiSummaryLength || 'medium');
  const [saving, setSaving] = useState(false);
  const [aiInfo, setAiInfo] = useState(null);

  useEffect(() => {
    aiApi
      .status()
      .then(({ data }) => setAiInfo(data.ai))
      .catch(() => setAiInfo(null));
  }, []);

  const handleSavePrefs = async () => {
    setSaving(true);
    try {
      const { data } = await authApi.updateProfile({
        preferences: { theme, defaultView, aiSummaryLength },
      });
      updateUserState(data.user);
      localStorage.setItem('docuvault_view', defaultView);
      toast.success('Settings saved.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Settings
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Configure appearance, defaults, and inspect connected backend services.
        </p>
      </div>

      {/* Appearance */}
      <div className="card p-6 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Appearance</h2>
        <div className="grid grid-cols-3 gap-3">
          {[
            { id: 'light', label: 'Light', icon: Sun },
            { id: 'dark', label: 'Dark', icon: Moon },
            { id: 'system', label: 'System', icon: Monitor },
          ].map((opt) => {
            const Icon = opt.icon;
            const active = theme === opt.id;
            return (
              <button
                key={opt.id}
                onClick={() => setTheme(opt.id)}
                className={`p-3.5 rounded-xl border flex flex-col items-center gap-2 text-xs font-medium transition-all ${
                  active
                    ? 'border-brand-500 bg-brand-50/70 dark:bg-brand-500/15 text-brand-700 dark:text-brand-300'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon className="w-5 h-5" />
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Preferences */}
      <div className="card p-6 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Workspace Defaults</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label">Default Document View</label>
            <select
              value={defaultView}
              onChange={(e) => setDefaultView(e.target.value)}
              className="input"
            >
              <option value="grid">Grid View</option>
              <option value="list">List Table View</option>
            </select>
          </div>
          <div>
            <label className="label">Default AI Summary Length</label>
            <select
              value={aiSummaryLength}
              onChange={(e) => setAiSummaryLength(e.target.value)}
              className="input"
            >
              <option value="short">Short (2 sentences)</option>
              <option value="medium">Medium (1 paragraph)</option>
              <option value="detailed">Detailed (multi-paragraph)</option>
            </select>
          </div>
        </div>
        <div className="flex justify-end">
          <button onClick={handleSavePrefs} disabled={saving} className="btn-primary text-xs sm:text-sm">
            <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </div>

      {/* AI Integration Status */}
      <div className="card p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-brand-500" /> AI &amp; OCR Configuration
          </h2>
          {aiInfo && (
            <Badge variant={aiInfo.mode === 'cloud-llm' ? 'success' : 'brand'}>
              {aiInfo.provider}
            </Badge>
          )}
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          {aiInfo?.note || 'Checking AI service status...'}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-xs">
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
            <p className="text-slate-400">Model</p>
            <p className="font-medium text-slate-800 dark:text-slate-200 mt-0.5 truncate">
              {aiInfo?.model || '—'}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
            <p className="text-slate-400">Embeddings</p>
            <p className="font-medium text-slate-800 dark:text-slate-200 mt-0.5">
              {aiInfo?.embeddingProvider || '—'}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
            <p className="text-slate-400">OCR (Tesseract)</p>
            <p className="font-medium text-slate-800 dark:text-slate-200 mt-0.5">
              {aiInfo?.ocrEnabled ? 'Enabled' : 'Disabled'}
            </p>
          </div>
        </div>
      </div>

      {/* Security overview */}
      <div className="card p-6 flex items-start gap-3">
        <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 shrink-0">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">Security Active</p>
          <p>
            All API keys remain strictly on the backend server. Documents are protected by JWT
            verification, bcrypt password hashing, per-resource ownership checks, rate limiting, and
            SHA-256 content verification.
          </p>
        </div>
      </div>

      <div className="card p-5 flex items-center gap-3 text-xs text-slate-500">
        <Database className="w-4 h-4 text-slate-400 shrink-0" />
        <span>
          Storage provider &amp; database are configured via <code className="font-mono">backend/.env</code>{' '}
          (supports Local, AWS S3-compatible, and Cloudinary).
        </span>
      </div>
    </div>
  );
};
