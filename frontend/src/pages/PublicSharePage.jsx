import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Download, AlertCircle, Clock, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '../components/common/BrandLogo';
import { FileIcon } from '../components/common/FileIcon';
import { Badge, Spinner } from '../components/common/UI';
import { sharesApi, getErrorMessage } from '../api/client';
import { formatBytes, formatDateTime } from '../utils/format';

export const PublicSharePage = () => {
  const { token } = useParams();
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    sharesApi
      .publicInfo(token)
      .then(({ data }) => setInfo(data))
      .catch((err) => setError(getErrorMessage(err, 'This share link is invalid or expired.')))
      .finally(() => setLoading(false));
  }, [token]);

  const doc = info?.document;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
      <header className="h-16 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 flex items-center justify-between">
        <Link to="/">
          <BrandLogo size="sm" />
        </Link>
        <Link to="/login" className="btn-secondary text-xs py-1.5 px-3">
          Sign in
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center p-4">
        {loading ? (
          <Spinner className="w-7 h-7 text-brand-600" />
        ) : error ? (
          <div className="card p-8 max-w-md w-full text-center space-y-3">
            <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
            <h1 className="text-lg font-semibold text-slate-900 dark:text-white">
              Link Unavailable
            </h1>
            <p className="text-sm text-slate-500">{error}</p>
            <Link to="/" className="btn-primary inline-flex text-xs mt-2">
              Go to DocuVault
            </Link>
          </div>
        ) : (
          <div className="card p-6 sm:p-8 max-w-lg w-full space-y-5">
            <div className="flex items-start gap-4">
              <FileIcon category={doc.category} extension={doc.extension} size="lg" />
              <div className="min-w-0 flex-1">
                <h1 className="text-lg font-bold text-slate-900 dark:text-white break-words">
                  {doc.title}
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Shared by {info.share.sharedBy} · {formatBytes(doc.size)} ·{' '}
                  {doc.extension?.toUpperCase()}
                </p>
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  <Badge variant="brand">
                    <ShieldCheck className="w-3 h-3" /> Secure Link
                  </Badge>
                  <Badge variant="default">
                    <Clock className="w-3 h-3" /> Expires {formatDateTime(info.share.expiresAt)}
                  </Badge>
                </div>
              </div>
            </div>

            {doc.description && (
              <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg">
                {doc.description}
              </p>
            )}

            {doc.summary?.short && (
              <div className="p-3.5 rounded-xl bg-brand-50/50 dark:bg-brand-500/10 border border-brand-200/70 dark:border-brand-800/50">
                <p className="text-[11px] font-semibold text-brand-700 dark:text-brand-300 mb-1">
                  AI Summary
                </p>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {doc.summary.short}
                </p>
              </div>
            )}

            <a
              href={sharesApi.publicFileUrl(token, false)}
              className="btn-primary w-full py-2.5"
            >
              <Download className="w-4 h-4" /> Download Document
            </a>
          </div>
        )}
      </main>
    </div>
  );
};
