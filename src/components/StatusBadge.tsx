import React from 'react';

type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'teal';

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'border-slate-200 bg-slate-100 text-slate-700',
  info: 'border-sky-200 bg-sky-50 text-sky-800',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  warning: 'border-amber-200 bg-amber-50 text-amber-900',
  danger: 'border-rose-200 bg-rose-50 text-rose-800',
  teal: 'border-teal-200 bg-teal-50 text-teal-800',
};

interface StatusBadgeProps {
  tone?: BadgeTone;
  children: React.ReactNode;
  pulse?: boolean;
  className?: string;
}

export function StatusBadge({
  tone = 'neutral',
  children,
  pulse = false,
  className = '',
}: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${TONE_CLASSES[tone]} ${className}`}
    >
      {pulse && (
        <span className="relative inline-flex h-2.5 w-2.5" aria-hidden="true">
          <span className="gt-live-dot relative inline-flex h-2.5 w-2.5 rounded-full bg-current" />
        </span>
      )}
      {children}
    </span>
  );
}
