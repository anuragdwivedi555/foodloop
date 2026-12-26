import { FoodCategory, WorkflowStatus } from '../types';

export const CATEGORY_LABELS: Record<FoodCategory, string> = {
  cooked_meals: 'Cooked Meals',
  bakery: 'Bakery & Bread',
  produce: 'Fresh Produce',
  dairy: 'Dairy & Chilled',
  packaged: 'Packaged Goods',
  beverages: 'Beverages',
  mixed: 'Mixed Surplus',
};

export const STATUS_CONFIG: Record<
  WorkflowStatus,
  { label: string; bg: string; text: string; dot: string; border: string }
> = {
  available: {
    label: 'Available',
    bg: 'bg-lime-100',
    text: 'text-forest-900',
    dot: 'bg-lime-500',
    border: 'border-lime-200',
  },
  requested: {
    label: 'Requested',
    bg: 'bg-amber-50',
    text: 'text-amber-800',
    dot: 'bg-amber-500',
    border: 'border-amber-200',
  },
  accepted: {
    label: 'Accepted',
    bg: 'bg-emerald-50',
    text: 'text-emerald-800',
    dot: 'bg-emerald-600',
    border: 'border-emerald-200',
  },
  pickup_assigned: {
    label: 'Pickup Assigned',
    bg: 'bg-sky-50',
    text: 'text-sky-800',
    dot: 'bg-sky-600',
    border: 'border-sky-200',
  },
  picked_up: {
    label: 'Picked Up',
    bg: 'bg-indigo-50',
    text: 'text-indigo-800',
    dot: 'bg-indigo-600',
    border: 'border-indigo-200',
  },
  delivered: {
    label: 'Handed Over',
    bg: 'bg-forest-100',
    text: 'text-forest-900',
    dot: 'bg-forest-800',
    border: 'border-forest-200',
  },
  rejected: {
    label: 'Rejected',
    bg: 'bg-rose-50',
    text: 'text-rose-800',
    dot: 'bg-rose-500',
    border: 'border-rose-200',
  },
  cancelled: {
    label: 'Cancelled',
    bg: 'bg-stone-100',
    text: 'text-stone-700',
    dot: 'bg-stone-400',
    border: 'border-stone-200',
  },
  expired: {
    label: 'Expired',
    bg: 'bg-red-50',
    text: 'text-red-700',
    dot: 'bg-red-500',
    border: 'border-red-200',
  },
};

export const WORKFLOW_STEPS: WorkflowStatus[] = [
  'available',
  'requested',
  'accepted',
  'pickup_assigned',
  'picked_up',
  'delivered',
];

export function formatDateTime(iso?: string | Date | null): string {
  if (!iso) return '—';
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRelativeDeadline(iso?: string | null): { text: string; urgent: boolean; expired: boolean } {
  if (!iso) return { text: 'No deadline', urgent: false, expired: false };
  const diffMs = new Date(iso).getTime() - Date.now();
  if (diffMs <= 0) return { text: 'Expired', urgent: true, expired: true };
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return { text: `${mins}m left`, urgent: true, expired: false };
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hrs < 24) {
    return { text: `${hrs}h${remMins ? ` ${remMins}m` : ''} left`, urgent: hrs <= 2, expired: false };
  }
  const days = Math.floor(hrs / 24);
  return { text: `${days}d ${hrs % 24}h left`, urgent: false, expired: false };
}

export function toDateTimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * Compresses an uploaded image file client-side to a lightweight JPEG data URL
 * so uploads work cleanly even when external Cloudinary credentials are not configured.
 */
export function compressImageFile(file: File, maxWidth = 960, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas not supported'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

export function getGoogleMapsUrl(lat?: number | null, lng?: number | null, address?: string): string {
  if (typeof lat === 'number' && typeof lng === 'number') {
    return `https://www.openstreetmap.org/directions?to=${lat}%2C${lng}`;
  }
  return `https://www.openstreetmap.org/search?query=${encodeURIComponent(address || 'Bengaluru')}`;
}
