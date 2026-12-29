import React from 'react';
import { ShieldCheck } from 'lucide-react';

export const BrandLogo = ({ size = 'md', showTagline = false }) => {
  const iconBox = size === 'sm' ? 'w-7 h-7 rounded-lg' : 'w-8 h-8 rounded-xl';
  const icon = size === 'sm' ? 'w-4 h-4' : 'w-4.5 h-4.5';
  const text = size === 'sm' ? 'text-sm' : 'text-base';

  return (
    <div className="inline-flex items-center gap-2.5">
      <div
        className={`${iconBox} bg-gradient-to-br from-brand-600 to-indigo-500 text-white flex items-center justify-center shadow-sm shadow-brand-600/30`}
      >
        <ShieldCheck className={icon} strokeWidth={2.2} />
      </div>
      <div className="leading-none">
        <span className={`${text} font-bold tracking-tight text-slate-900 dark:text-white`}>
          Docu<span className="text-brand-600 dark:text-brand-400">Vault</span>
        </span>
        {showTagline && (
          <span className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mt-0.5 tracking-wide uppercase">
            AI Workspace
          </span>
        )}
      </div>
    </div>
  );
};
