import React from 'react';
import { SEVERITY_BADGE_STYLES, STATUS_BADGE_STYLES } from '../services/constants';

export function StatusBadge({ status }) {
  const cls = STATUS_BADGE_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  const dotColor =
    status === 'Resolved'
      ? 'bg-emerald-500'
      : status === 'In Progress'
        ? 'bg-blue-500'
        : 'bg-amber-500';
  const displayLabel = status === 'Resolved' ? 'Rectified' : status || 'Unknown';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
      {displayLabel}
    </span>
  );
}

export function SeverityBadge({ severity }) {
  const cls = SEVERITY_BADGE_STYLES[severity] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {severity || 'Unknown'}
    </span>
  );
}

export function PriorityPill({ priority }) {
  const score = Number(priority) || 0;
  const tone =
    score >= 85
      ? 'text-red-700 bg-red-50'
      : score >= 65
        ? 'text-orange-700 bg-orange-50'
        : score >= 40
          ? 'text-amber-700 bg-amber-50'
          : 'text-emerald-700 bg-emerald-50';
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold tabular-nums ${tone}`}>
      {score}
      <span className="text-[10px] font-medium opacity-70">/100</span>
    </span>
  );
}
