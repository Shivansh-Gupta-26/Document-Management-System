import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Sparkles,
  ShieldCheck,
  Search,
  FolderKanban,
  History,
  Share2,
  ScanText,
  FileCheck2,
  Sun,
  Moon,
  CheckCircle2,
} from 'lucide-react';
import { BrandLogo } from '../components/common/BrandLogo';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

const features = [
  {
    icon: Sparkles,
    title: 'AI Summarizer & RAG Chat',
    desc: 'Generate short, medium, or detailed summaries, extract key points, and ask questions grounded in your document content with source citations.',
  },
  {
    icon: Search,
    title: 'Semantic Smart Search',
    desc: 'Find files by name, full text, tags, or semantic meaning using vector embeddings and hybrid ranking across your entire vault.',
  },
  {
    icon: ScanText,
    title: 'Built-in OCR Extraction',
    desc: 'Extract searchable text automatically from images (PNG/JPG) and parse PDFs, DOCX, TXT, CSV, and Excel spreadsheets.',
  },
  {
    icon: ShieldCheck,
    title: 'Enterprise-Grade Security',
    desc: 'JWT authentication, bcrypt hashing, strict owner and role-based access control, rate limiting, and SHA-256 duplicate detection.',
  },
  {
    icon: Share2,
    title: 'Granular Sharing & Links',
    desc: 'Share with registered users using read-only or edit permissions, revoke instantly, or create secure expiring public links.',
  },
  {
    icon: History,
    title: 'Full Version History',
    desc: 'Upload new revisions safely, inspect modification timelines, download earlier versions, and restore any prior version in one click.',
  },
];

export const LandingPage = () => {
  const { isDark, toggleTheme } = useTheme();
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/70 dark:border-slate-800/80 bg-white/80 dark:bg-slate-950/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <BrandLogo />
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Toggle theme"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {isAuthenticated ? (
              <Link to="/dashboard" className="btn-primary text-xs sm:text-sm">
                Open Workspace <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-ghost text-xs sm:text-sm">
                  Sign in
                </Link>
                <Link to="/register" className="btn-primary text-xs sm:text-sm">
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-brand-100/70 via-transparent to-transparent dark:from-brand-900/25 pointer-events-none" />
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 pt-20 pb-24 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-brand-200 dark:border-brand-800 bg-brand-50/80 dark:bg-brand-500/10 text-brand-700 dark:text-brand-300 text-xs font-medium mb-6">
            <Sparkles className="w-3.5 h-3.5" />
            AI-Powered Document Management Platform
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.1]">
            Every document, organized,
            <span className="block bg-gradient-to-r from-brand-600 to-indigo-400 bg-clip-text text-transparent">
              searchable &amp; intelligent.
            </span>
          </h1>

          <p className="mt-6 text-base sm:text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto leading-relaxed">
            DocuVault combines the clarity of Notion, the reliability of Google Drive, and built-in
            RAG intelligence so you can store, version, share, and chat with your files effortlessly.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Link to={isAuthenticated ? '/dashboard' : '/register'} className="btn-primary px-6 py-3 text-sm">
              {isAuthenticated ? 'Go to Dashboard' : 'Create Free Workspace'}
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link to="/login" className="btn-secondary px-6 py-3 text-sm">
              Sign in to Account
            </Link>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
            {['PDF, DOCX, XLSX, CSV, TXT & Images', 'SHA-256 Duplicate Detection', 'Version Control & Audit Logs'].map(
              (item) => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  {item}
                </span>
              )
            )}
          </div>
        </div>
      </section>

      {/* Mock workspace preview card */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 -mt-8 pb-20">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-elevated overflow-hidden">
          <div className="h-9 bg-slate-100/80 dark:bg-slate-800/80 border-b border-slate-200/80 dark:border-slate-700/80 px-4 flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
            <span className="ml-3 text-[11px] text-slate-500 font-medium">docuvault.app / dashboard</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-6">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
              <div className="flex items-center gap-2 text-brand-600 dark:text-brand-400 mb-2">
                <FolderKanban className="w-4 h-4" />
                <span className="text-xs font-semibold">Structured Folders</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Nested folder trees with private ownership, tags, favorites, and instant moves.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-brand-50/60 dark:bg-brand-500/10 border border-brand-200/70 dark:border-brand-800/60">
              <div className="flex items-center gap-2 text-brand-700 dark:text-brand-300 mb-2">
                <Sparkles className="w-4 h-4" />
                <span className="text-xs font-semibold">RAG Document Chat</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                &ldquo;What are the deadlines in this proposal?&rdquo; &rarr; Exact cited answers from your PDF.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 mb-2">
                <FileCheck2 className="w-4 h-4" />
                <span className="text-xs font-semibold">Zero Lost Revisions</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Every upload is versioned, hashed, logged, and safely restorable from Trash.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-24">
        <div className="text-center max-w-xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Built for serious document workflows
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
            Everything you need to manage personal knowledge bases, academic research, or team archives.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="card-hover p-6">
                <div className="w-10 h-10 rounded-xl bg-brand-50 dark:bg-brand-500/15 text-brand-600 dark:text-brand-400 flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {f.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                  {f.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 py-8 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <BrandLogo size="sm" />
          <p>DocuVault — Secure AI Document Management System</p>
        </div>
      </footer>
    </div>
  );
};
