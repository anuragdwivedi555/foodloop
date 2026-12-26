import { useState, useRef, useEffect } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { NotificationItem } from '../../types';
import { formatDateTime } from '../../utils/format';

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const res = await api.get<{ unreadCount: number; items: NotificationItem[] }>('/notifications');
      return res.data;
    },
    refetchInterval: 20000,
  });

  const markRead = useMutation({
    mutationFn: (id: string) => api.patch(`/notifications/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllRead = useMutation({
    mutationFn: () => api.patch('/notifications/read-all'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const unread = data?.unreadCount || 0;
  const items = data?.items || [];

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications (${unread} unread)`}
        className="relative inline-flex items-center justify-center rounded-lg border border-cream-200 bg-white p-2 text-stone-700 hover:text-forest-900 hover:bg-cream-100 transition"
      >
        <Bell className="w-4 h-4" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-lime-500 px-1 text-[10px] font-bold text-forest-950">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-cream-200 bg-white shadow-xl z-[500] overflow-hidden animate-fade-in">
          <div className="flex items-center justify-between border-b border-cream-200 px-4 py-3">
            <h3 className="font-display text-sm font-bold text-forest-900">Notifications</h3>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => markAllRead.mutate()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-forest-800 hover:underline"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-cream-100">
            {items.length === 0 ? (
              <p className="py-10 text-center text-sm text-stone-500">No notifications yet.</p>
            ) : (
              items.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    if (!n.readAt) markRead.mutate(n.id);
                  }}
                  className={`w-full text-left px-4 py-3 hover:bg-cream-50 transition ${
                    !n.readAt ? 'bg-forest-50/70' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-forest-900">{n.title}</p>
                    {!n.readAt && <span className="mt-1.5 h-2 w-2 rounded-full bg-lime-500 shrink-0" />}
                  </div>
                  <p className="mt-0.5 text-xs text-stone-600 leading-relaxed">{n.message}</p>
                  <p className="mt-1 text-[11px] text-stone-400">{formatDateTime(n.createdAt)}</p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
