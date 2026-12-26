import React from 'react';
import { LucideIcon } from 'lucide-react';

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-cream-200 bg-white px-6 py-14 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-forest-50 text-forest-800 mb-4">
        <Icon className="w-6 h-6" />
      </div>
      <h3 className="font-display text-base font-bold text-forest-900">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-stone-500">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function CardSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-2xl border border-cream-200 bg-white p-5 space-y-3 animate-pulse">
          <div className="h-36 w-full rounded-xl bg-cream-100" />
          <div className="h-4 w-3/4 rounded bg-cream-100" />
          <div className="h-3 w-full rounded bg-cream-100" />
          <div className="h-3 w-2/3 rounded bg-cream-100" />
          <div className="flex justify-between pt-2">
            <div className="h-6 w-20 rounded-full bg-cream-100" />
            <div className="h-8 w-24 rounded-lg bg-cream-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  accent = 'forest',
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: LucideIcon;
  accent?: 'forest' | 'lime' | 'amber' | 'sky';
}) {
  const accentStyles = {
    forest: 'bg-forest-50 text-forest-800',
    lime: 'bg-lime-100 text-forest-900',
    amber: 'bg-amber-50 text-amber-700',
    sky: 'bg-sky-50 text-sky-700',
  };

  return (
    <div className="rounded-2xl border border-cream-200 bg-white p-5 shadow-[0_2px_12px_rgba(20,58,42,0.03)] hover:shadow-[0_6px_20px_rgba(20,58,42,0.06)] transition">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">{label}</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-forest-900">{value}</p>
          {sublabel && <p className="mt-1 text-xs text-stone-500">{sublabel}</p>}
        </div>
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl shrink-0 ${accentStyles[accent]}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}
