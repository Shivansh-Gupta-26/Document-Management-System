import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Upload,
  Sun,
  Moon,
  Menu,
  LogOut,
  User,
  Settings,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { documentsApi, aiApi } from '../../api/client';
import { FileIcon } from '../common/FileIcon';
import { formatBytes } from '../../utils/format';

export const Topbar = ({ onOpenSidebar, onOpenUpload, onOpenPreview }) => {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [semanticMode, setSemanticMode] = useState(false);
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const searchRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) setDropdownOpen(false);
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        if (semanticMode) {
          const { data } = await aiApi.semanticSearch(query.trim());
          setResults(data.results || []);
        } else {
          const { data } = await documentsApi.list({ search: query.trim(), limit: 6 });
          setResults(data.documents || []);
        }
        setDropdownOpen(true);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [query, semanticMode]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setDropdownOpen(false);
    navigate(`/documents?search=${encodeURIComponent(query.trim())}${semanticMode ? '&semantic=1' : ''}`);
  };

  const initials = (user?.name || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 lg:px-6 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 flex-1 max-w-xl">
        <button
          onClick={onOpenSidebar}
          className="lg:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Global Search */}
        <div ref={searchRef} className="relative flex-1">
          <form onSubmit={handleSubmit} className="relative flex items-center">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => query.trim() && setDropdownOpen(true)}
              placeholder={semanticMode ? 'Semantic AI search...' : 'Search documents, tags, content...'}
              className="w-full h-10 pl-9 pr-20 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 focus:bg-white dark:focus:bg-slate-900 transition-all"
            />
            <button
              type="button"
              onClick={() => setSemanticMode((s) => !s)}
              title="Toggle AI Semantic Search"
              className={`absolute right-2 px-2 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 transition-colors ${
                semanticMode
                  ? 'bg-brand-600 text-white'
                  : 'bg-slate-200/70 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-300/70'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              AI
            </button>
          </form>

          {dropdownOpen && (
            <div className="absolute left-0 right-0 mt-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-elevated overflow-hidden z-40">
              {searching ? (
                <div className="px-4 py-3 text-xs text-slate-500">Searching...</div>
              ) : results.length === 0 ? (
                <div className="px-4 py-3 text-xs text-slate-500">No matching documents found.</div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {results.slice(0, 6).map((doc) => (
                    <button
                      key={doc._id}
                      onClick={() => {
                        setDropdownOpen(false);
                        setQuery('');
                        if (onOpenPreview) onOpenPreview(doc);
                        else navigate(`/documents?search=${encodeURIComponent(doc.title)}`);
                      }}
                      className="w-full px-3.5 py-2.5 flex items-center gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                    >
                      <FileIcon category={doc.category} extension={doc.extension} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {doc.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {doc.extension?.toUpperCase()} · {formatBytes(doc.size)}
                          {doc.score !== undefined ? ` · Match ${Math.round(doc.score * 100)}%` : ''}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-2">
        <button onClick={onOpenUpload} className="btn-primary h-9 px-3.5 text-xs sm:text-sm">
          <Upload className="w-4 h-4" />
          <span className="hidden sm:inline">Upload</span>
        </button>

        <button
          onClick={toggleTheme}
          className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100 transition-colors"
          aria-label="Toggle color theme"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* Profile dropdown */}
        <div ref={menuRef} className="relative">
          <button
            onClick={() => setMenuOpen((o) => !o)}
            className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <div className="w-8 h-8 rounded-full bg-brand-600 text-white text-xs font-semibold flex items-center justify-center">
              {initials}
            </div>
            <span className="hidden md:inline text-xs font-medium text-slate-700 dark:text-slate-200 max-w-[110px] truncate">
              {user?.name}
            </span>
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2 w-52 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-elevated py-1.5 z-40">
              <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {user?.name}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {user?.email}
                </p>
              </div>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  navigate('/profile');
                }}
                className="w-full px-3.5 py-2 text-xs text-left flex items-center gap-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <User className="w-3.5 h-3.5" /> Profile
              </button>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  navigate('/settings');
                }}
                className="w-full px-3.5 py-2 text-xs text-left flex items-center gap-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Settings className="w-3.5 h-3.5" /> Settings
              </button>
              <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
              <button
                onClick={async () => {
                  setMenuOpen(false);
                  await logout();
                  navigate('/login');
                }}
                className="w-full px-3.5 py-2 text-xs text-left flex items-center gap-2.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
