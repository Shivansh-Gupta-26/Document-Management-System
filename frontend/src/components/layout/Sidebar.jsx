import React from 'react';
import { NavLink, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Files,
  FolderKanban,
  Clock,
  Star,
  Share2,
  Trash2,
  Sparkles,
  Activity,
  User,
  Settings,
  X,
} from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';
import { useAuth } from '../../context/AuthContext';
import { formatBytes } from '../../utils/format';

const primaryNav = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/documents', label: 'All Documents', icon: Files },
  { to: '/folders', label: 'My Folders', icon: FolderKanban },
  { to: '/recent', label: 'Recent', icon: Clock },
  { to: '/favorites', label: 'Favorites', icon: Star },
  { to: '/shared', label: 'Shared', icon: Share2 },
  { to: '/trash', label: 'Trash', icon: Trash2 },
];

const intelligenceNav = [
  { to: '/ai-assistant', label: 'AI Assistant', icon: Sparkles, accent: true },
  { to: '/activity', label: 'Activity History', icon: Activity },
];

const accountNav = [
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const NavItem = ({ item, onNavigate }) => {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      onClick={onNavigate}
      className={({ isActive }) =>
        `group flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-all duration-150 ${
          isActive
            ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon
            className={`w-4 h-4 shrink-0 ${
              isActive
                ? 'text-brand-600 dark:text-brand-400'
                : item.accent
                  ? 'text-brand-500'
                  : 'text-slate-400 dark:text-slate-500 group-hover:text-slate-600 dark:group-hover:text-slate-300'
            }`}
          />
          <span className="truncate">{item.label}</span>
          {item.accent && (
            <span className="ml-auto text-[10px] font-semibold px-1.5 py-0.5 rounded bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300">
              AI
            </span>
          )}
        </>
      )}
    </NavLink>
  );
};

export const Sidebar = ({ open, onClose }) => {
  const { user } = useAuth();
  const used = user?.storageUsed || 0;
  const quota = user?.storageQuota || 500 * 1024 * 1024;
  const percent = Math.min(100, quota > 0 ? Math.round((used / quota) * 100) : 0);

  const content = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 w-64">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 shrink-0">
        <Link to="/dashboard" onClick={onClose}>
          <BrandLogo showTagline />
        </Link>
        <button
          onClick={onClose}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Close sidebar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div className="space-y-0.5">
          <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Workspace
          </p>
          {primaryNav.map((item) => (
            <NavItem key={item.to} item={item} onNavigate={onClose} />
          ))}
        </div>

        <div className="space-y-0.5">
          <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Intelligence
          </p>
          {intelligenceNav.map((item) => (
            <NavItem key={item.to} item={item} onNavigate={onClose} />
          ))}
        </div>

        <div className="space-y-0.5">
          <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Account
          </p>
          {accountNav.map((item) => (
            <NavItem key={item.to} item={item} onNavigate={onClose} />
          ))}
        </div>
      </nav>

      {/* Storage usage meter */}
      <div className="p-4 border-t border-slate-100 dark:border-slate-800/80 shrink-0">
        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-medium text-slate-700 dark:text-slate-200">Storage</span>
            <span className="text-slate-500 dark:text-slate-400">{percent}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                percent > 85 ? 'bg-rose-500' : percent > 65 ? 'bg-amber-500' : 'bg-brand-600'
              }`}
              style={{ width: `${Math.max(percent, used > 0 ? 3 : 0)}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
            {formatBytes(used)} of {formatBytes(quota)} used
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop */}
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0">{content}</aside>
      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]" onClick={onClose} />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
};
