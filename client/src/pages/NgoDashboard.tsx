import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Compass, Inbox, CheckCircle2, QrCode, MapPin, Phone, Truck } from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { FoodDiscoveryView } from './ExplorePage';
import { StatCard, EmptyState, CardSkeleton } from '../components/ui/EmptyState';
import { StatusBadge, DemoBadge } from '../components/ui/StatusBadge';
import { WorkflowTimeline } from '../components/ui/WorkflowTimeline';
import { QrDisplayModal } from '../components/qr/QrDisplayModal';
import { api } from '../services/api';
import { FoodRequestItem } from '../types';
import { formatDateTime } from '../utils/format';
import { useLanguage } from '../contexts/LanguageContext';
import { useToast } from '../contexts/ToastContext';

export function NgoDashboard() {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'discover' | 'requests'>('discover');
  const [qrTarget, setQrTarget] = useState<{ requestId: string; title: string } | null>(null);

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['my-requests', 'ngo'],
    queryFn: async () => (await api.get<FoodRequestItem[]>('/requests/my')).data,
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/requests/${id}/cancel`),
    onSuccess: () => {
      showToast('Request cancelled.', 'info');
      queryClient.invalidateQueries({ queryKey: ['my-requests'] });
      queryClient.invalidateQueries({ queryKey: ['donations-explore'] });
    },
    onError: (err: any) => showToast(err?.message || 'Could not cancel request.', 'error'),
  });

  const pending = requests.filter((r) => r.status === 'requested').length;
  const active = requests.filter((r) => ['accepted', 'pickup_assigned', 'picked_up'].includes(r.status)).length;
  const completed = requests.filter((r) => r.status === 'delivered').length;

  return (
    <DashboardLayout
      title={t('ngo_title')}
      subtitle="Discover safe surplus food nearby, request exact portions, and generate single-use QR passes for handover."
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Pending Approval" value={pending} icon={Inbox} accent="amber" />
        <StatCard label="Active Pickups" value={active} icon={Truck} accent="sky" />
        <StatCard label="Completed Receipts" value={completed} icon={CheckCircle2} accent="forest" />
      </div>

      <div className="flex items-center gap-2 border-b border-cream-200 pb-2">
        <button
          type="button"
          onClick={() => setTab('discover')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition ${
            tab === 'discover' ? 'bg-forest-900 text-white' : 'text-stone-600 hover:bg-cream-100'
          }`}
        >
          <Compass className="w-4 h-4" />
          Browse Food
        </button>
        <button
          type="button"
          onClick={() => setTab('requests')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition ${
            tab === 'requests' ? 'bg-forest-900 text-white' : 'text-stone-600 hover:bg-cream-100'
          }`}
        >
          <Inbox className="w-4 h-4" />
          My Requests ({requests.length})
        </button>
      </div>

      {tab === 'discover' ? (
        <FoodDiscoveryView embedded />
      ) : isLoading ? (
        <CardSkeleton count={2} />
      ) : requests.length === 0 ? (
        <EmptyState
          icon={Compass}
          title="You haven’t requested any food yet"
          description="Browse available surplus food listings and request the exact quantity your community needs."
          action={
            <button
              type="button"
              onClick={() => setTab('discover')}
              className="rounded-xl bg-forest-900 px-4 py-2.5 text-sm font-bold text-white"
            >
              Browse Food Now
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          {requests.map((r) => (
            <div key={r.id} className="rounded-2xl border border-cream-200 bg-white p-5 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={r.status} />
                    {r.isDemo && <DemoBadge />}
                    <span className="text-xs text-stone-400">{formatDateTime(r.createdAt)}</span>
                  </div>
                  <h3 className="font-display text-base font-bold text-forest-950">
                    {r.donation?.title || 'Donation'}
                  </h3>
                  <p className="text-sm text-stone-600">
                    Donor: <strong className="text-forest-900">{r.donor.name}</strong> • Quantity:{' '}
                    <strong className="text-forest-900">
                      {r.requestedQuantity} {r.donation?.unit || 'units'}
                    </strong>
                  </p>
                  {r.donation?.pickupAddress && (
                    <p className="flex items-center gap-1.5 text-xs text-stone-600">
                      <MapPin className="w-3.5 h-3.5 text-forest-700 shrink-0" />
                      <span>{r.donation.pickupAddress}</span>
                    </p>
                  )}
                  {r.donor.phone && (
                    <p className="flex items-center gap-1.5 text-xs text-forest-800 font-medium">
                      <Phone className="w-3.5 h-3.5" />
                      Donor contact: {r.donor.phone}
                    </p>
                  )}
                  {r.pickup?.volunteer && (
                    <p className="text-xs text-sky-800 font-medium">
                      Assigned Volunteer: <strong>{r.pickup.volunteer.name}</strong> ({r.pickup.volunteer.vehicleInfo})
                      {r.pickup.volunteer.phone ? ` • ${r.pickup.volunteer.phone}` : ''}
                    </p>
                  )}
                  {r.donorDecisionNote && (
                    <p className="text-xs text-stone-500 italic">Donor note: “{r.donorDecisionNote}”</p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  {['accepted', 'pickup_assigned', 'picked_up'].includes(r.status) && (
                    <button
                      type="button"
                      onClick={() => setQrTarget({ requestId: r.id, title: r.donation?.title || 'Handover' })}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-forest-900 px-4 py-2 text-xs font-bold text-white hover:bg-forest-800 transition"
                    >
                      <QrCode className="w-4 h-4 text-lime-300" />
                      Show QR Handover Pass
                    </button>
                  )}
                  {['requested', 'accepted'].includes(r.status) && (
                    <button
                      type="button"
                      onClick={() => cancelMutation.mutate(r.id)}
                      disabled={cancelMutation.isPending}
                      className="rounded-xl border border-cream-200 px-3.5 py-2 text-xs font-semibold text-stone-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>

              <WorkflowTimeline status={r.status} />
            </div>
          ))}
        </div>
      )}

      <QrDisplayModal
        open={Boolean(qrTarget)}
        onClose={() => setQrTarget(null)}
        requestId={qrTarget?.requestId || null}
        donationTitle={qrTarget?.title}
      />
    </DashboardLayout>
  );
}
