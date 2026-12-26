import React from 'react';
import { AlertCircle, FolderOpen } from 'lucide-react';
import type { CaseStatus, RiskLevel } from '../../types';

export const RiskText: React.FC<{ level: RiskLevel; score?: number }> = ({ level, score }) => {
  const styles: Record<RiskLevel, string> = {
    critical: 'text-rose-700 dark:text-rose-400 font-semibold',
    high: 'text-orange-700 dark:text-orange-400 font-semibold',
    medium: 'text-amber-700 dark:text-amber-400 font-medium',
    low: 'text-emerald-700 dark:text-emerald-400 font-medium',
  };
  const label = level.charAt(0).toUpperCase() + level.slice(1);
  return (
    <span className={`text-xs tabular-nums whitespace-nowrap ${styles[level]}`}>
      {label}
      {typeof score === 'number' ? ` · ${score}%` : ''}
    </span>
  );
};

export const StatusText: React.FC<{ status: CaseStatus | string }> = ({ status }) => {
  const formatted = status.replace(/_/g, ' ');
  const label = formatted.charAt(0).toUpperCase() + formatted.slice(1);
  const color =
    status === 'verified' || status === 'approved'
      ? 'text-emerald-700 dark:text-emerald-400'
      : status === 'rejected' || status === 'mismatch'
        ? 'text-rose-700 dark:text-rose-400'
        : status === 'pending_verification' || status === 'further_examination'
          ? 'text-amber-700 dark:text-amber-400'
          : 'text-sky-700 dark:text-cyan-400';

  return <span className={`text-xs font-medium whitespace-nowrap ${color}`}>{label}</span>;
};

export const ModuleHeader: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
  note?: string;
}> = ({ title, description, action, note }) => (
  <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
    <div className="min-w-0">
      <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
        {title}
      </h1>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-3xl leading-relaxed">
        {description}
      </p>
      {note && (
        <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-400">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{note}</span>
        </p>
      )}
    </div>
    {action && <div className="flex flex-wrap items-center gap-2 shrink-0">{action}</div>}
  </div>
);

export const Panel: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div
    className={`rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1829] ${className}`}
  >
    {children}
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
    <FolderOpen className="w-9 h-9 text-slate-400 dark:text-slate-500 mb-3" />
    <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{title}</p>
    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-md">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);
