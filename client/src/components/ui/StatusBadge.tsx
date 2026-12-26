import { STATUS_CONFIG } from '../../utils/format';
import { WorkflowStatus } from '../../types';

export function StatusBadge({ status, className = '' }: { status: WorkflowStatus | string; className?: string }) {
  const cfg = STATUS_CONFIG[status as WorkflowStatus] || {
    label: status,
    bg: 'bg-stone-100',
    text: 'text-stone-700',
    dot: 'bg-stone-400',
    border: 'border-stone-200',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${cfg.bg} ${cfg.text} ${cfg.border} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} aria-hidden="true" />
      {cfg.label}
    </span>
  );
}

export function DemoBadge({ label = 'Demo Data' }: { label?: string }) {
  return (
    <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 whitespace-nowrap">
      {label}
    </span>
  );
}

export function VerificationBadge({ status }: { status: 'pending' | 'approved' | 'rejected' }) {
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
        Verified
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
        Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
      Pending Review
    </span>
  );
}
