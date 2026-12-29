import React from 'react';
import {
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  FileCode2,
  File,
} from 'lucide-react';

export const FileIcon = ({ category = 'other', extension = '', size = 'md', className = '' }) => {
  const sizeMap = {
    sm: 'w-8 h-8 rounded-lg',
    md: 'w-10 h-10 rounded-xl',
    lg: 'w-12 h-12 rounded-xl',
  };
  const iconSizeMap = {
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-6 h-6',
  };

  let bg = 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300';
  let Icon = File;

  if (category === 'pdf' || extension === '.pdf') {
    bg = 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400';
    Icon = FileText;
  } else if (category === 'document' || extension === '.docx' || extension === '.doc') {
    bg = 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400';
    Icon = FileText;
  } else if (category === 'spreadsheet' || extension === '.xlsx' || extension === '.csv') {
    bg = 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400';
    Icon = FileSpreadsheet;
  } else if (category === 'image' || ['.png', '.jpg', '.jpeg'].includes(extension)) {
    bg = 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400';
    Icon = ImageIcon;
  } else if (category === 'text' || extension === '.txt') {
    bg = 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400';
    Icon = FileCode2;
  }

  return (
    <div
      className={`${sizeMap[size] || sizeMap.md} ${bg} flex items-center justify-center shrink-0 ${className}`}
    >
      <Icon className={iconSizeMap[size] || iconSizeMap.md} />
    </div>
  );
};
