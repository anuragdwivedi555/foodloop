import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Truck,
  MapPin,
  Navigation,
  Phone,
  CheckCircle2,
  QrCode,
  Clock,
  PackageCheck,
  Inbox,
  HandHeart,
  Hourglass,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { StatCard, EmptyState, CardSkeleton } from '../components/ui/EmptyState';
import { StatusBadge, DemoBadge } from '../components/ui/StatusBadge';
import { WorkflowTimeline } from '../components/ui/WorkflowTimeline';
import { QrScannerModal } from '../components/qr/QrScannerModal';
import { ReadAloudButton } from '../components/ui/VoiceControls';
import { api } from '../services/api';
import { AvailablePickupRequest, PickupTask } from '../types';
import { CATEGORY_LABELS, formatDateTime, formatRelativeDeadline, getGoogleMapsUrl } from '../utils/format';
import { useToast } from '../contexts/ToastContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';

export function VolunteerDashboard() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'my' | 'open'>('open');
  const [scanTarget, setScanTarget] = useState<{ requestId: string; title: string } | null>(null);

  const isApproved = user?.verificationStatus === 'approved';

  const { data: pickups = [], isLoading } = useQuery({
    queryKey: ['my-pickups'],
    queryFn: async () => (await api.get<PickupTask[]>('/pickups/my')).data,
  });

  const { data: openRequests = [], isLoading: loadingOpen } = useQuery({
    queryKey: ['available-pickups'],
    queryFn: async () => (await api.get<AvailablePickupRequest[]>('/pickups/available')).data,
    enabled: Boolean(isApproved),
    refetchInterval: 20000,
  });

  const claimPickup = useMutation({
    mutationFn: (requestId: string) => api.post(`/pickups/requests/${requestId}/claim`),
    onSuccess: (res) => {
      showToast(res.message || 'Pickup accepted! Details unlocked in My Pickups.', 'success');
      queryClient.invalidateQueries({ queryKey: ['available-pickups'] });
      queryClient.invalidateQueries({ queryKey: ['my-pickups'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      setTab('my');
    },
    onError: (err: any) => showToast(err?.message || 'Unable to accept pickup.', 'error'),
  });

  const markPickedUp = useMutation({
    mutationFn: (id: string) =>
      api.patch(`/pickups/${id}/status`, { status: 'picked_up', note: 'Food collected by volunteer' }),
    onSuccess: () => {
      showToast('Marked as collected! Proceed to NGO and verify handover via QR.', 'success');
      queryClient.invalidateQueries({ queryKey: ['my-pickups'] });
      queryClient.invalidateQueries({ queryKey: ['my-requests'] });
    },
    onError: (err: any) => showToast(err?.message || 'Unable to update pickup.', 'error'),
  });

  const assigned = pickups.filter((p) => p.status === 'pickup_assigned').length;
  const inTransit = pickups.filter((p) => p.status === 'picked_up').length;
  const completed = pickups.filter((p) => p.status === 'delivered').length;
  const readyToClaim = openRequests.filter((r) => r.canClaim).length;

  return (
    <DashboardLayout
      title={t('volunteer_title')}
      subtitle="See open NGO & donor requests needing pickup, accept ready pickups, and verify handovers via QR or manual code."
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Open Requests"
          value={openRequests.length}
          sublabel={readyToClaim > 0 ? `${readyToClaim} ready to accept` : 'Checking live queue'}
          icon={Inbox}
          accent="lime"
        />
        <StatCard label="Assigned Pickups" value={assigned} icon={Clock} accent="sky" />
        <StatCard label="In Transit" value={inTransit} icon={Truck} accent="amber" />
        <StatCard label="Completed Deliveries" value={completed} icon={CheckCircle2} accent="forest" />
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-cream-200 pb-2">
        <button
          type="button"
          onClick={() => setTab('open')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
            tab === 'open' ? 'bg-forest-900 text-white' : 'text-stone-600 hover:bg-cream-100'
          }`}
        >
          <Inbox className="w-4 h-4" />
          Open Requests &amp; Pickups ({openRequests.length})
          {readyToClaim > 0 && (
            <span className="rounded-full bg-lime-400 px-2 py-0.5 text-[10px] font-extrabold text-forest-950">
              {readyToClaim} Ready
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setTab('my')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
            tab === 'my' ? 'bg-forest-900 text-white' : 'text-stone-600 hover:bg-cream-100'
          }`}
        >
          <Truck className="w-4 h-4" />
          My Assigned Pickups ({pickups.length})
        </button>
      </div>

      {tab === 'open' ? (
        !isApproved ? (
          <EmptyState
            icon={Hourglass}
            title="Admin verification required"
            description="Once an administrator approves your volunteer account, all open NGO and donor requests (including earlier ones) will appear here for you to accept."
          />
        ) : loadingOpen ? (
          <CardSkeleton count={2} />
        ) : openRequests.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title="No open requests right now"
            description="When an NGO requests food or a donor accepts a request without a volunteer assigned yet, it will appear here immediately — even if created before you joined."
          />
        ) : (
          <div className="space-y-4">
            {openRequests.map((item) => {
              const deadline = formatRelativeDeadline(item.donation.collectionDeadline);
              return (
                <div
                  key={item.requestId}
                  className="rounded-2xl border border-cream-200 bg-white p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {item.canClaim ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-lime-300 bg-lime-100 px-2.5 py-0.5 text-xs font-bold text-forest-950">
                          <span className="h-1.5 w-1.5 rounded-full bg-lime-600" />
                          Ready for Volunteer Pickup
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                          <Hourglass className="w-3 h-3" />
                          Awaiting Donor Approval
                        </span>
                      )}
                      {item.isDemo && <DemoBadge />}
                      <span className={`text-xs font-semibold ${deadline.urgent ? 'text-amber-700' : 'text-stone-500'}`}>
                        {deadline.text}
                      </span>
                    </div>

                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-forest-700">
                        {CATEGORY_LABELS[item.donation.category]}
                      </p>
                      <h3 className="font-display text-lg font-bold text-forest-950">
                        {item.donation.title}
                      </h3>
                      <p className="text-sm text-stone-600 mt-0.5">
                        <strong className="text-forest-900">
                          {item.requestedQuantity} {item.donation.unit}
                        </strong>{' '}
                        · Donor: <strong>{item.donor.name}</strong> → NGO: <strong>{item.ngo.name}</strong>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-stone-600">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-forest-700" />
                        Pickup area: {item.donation.area}, {item.donation.city}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-sky-700" />
                        Drop-off area: {item.ngo.area}
                      </span>
                    </div>

                    {item.message && (
                      <p className="text-xs italic text-stone-600 bg-cream-50 border border-cream-200 rounded-lg px-3 py-2">
                        NGO note: “{item.message}”
                      </p>
                    )}

                    <p className="text-[11px] text-stone-400">
                      Exact pickup address and private phone numbers unlock automatically after you accept the pickup.
                    </p>
                  </div>

                  <div className="shrink-0 lg:w-52 flex flex-col gap-2">
                    {item.canClaim ? (
                      <button
                        type="button"
                        onClick={() => claimPickup.mutate(item.requestId)}
                        disabled={claimPickup.isPending}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-forest-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-forest-800 disabled:opacity-60 transition"
                      >
                        <HandHeart className="w-4 h-4 text-lime-300" />
                        {claimPickup.isPending ? 'Accepting...' : 'Accept Pickup'}
                      </button>
                    ) : (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-center text-xs font-medium text-amber-900">
                        You can accept this pickup as soon as the donor approves the NGO request.
                      </div>
                    )}
                    <ReadAloudButton
                      text={`${item.canClaim ? 'Pickup ready to accept' : 'Pending NGO request awaiting donor approval'}: ${item.donation.title}, ${item.requestedQuantity} ${item.donation.unit}. From ${item.donor.name} in ${item.donation.area} to ${item.ngo.name} in ${item.ngo.area}.`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : isLoading ? (
        <CardSkeleton count={2} />
      ) : pickups.length === 0 ? (
        <EmptyState
          icon={Truck}
          title="No pickup tasks assigned yet"
          description="Check the Open Requests & Pickups tab to accept an available pickup, or wait for a donor/admin to assign you."
          action={
            isApproved ? (
              <button
                type="button"
                onClick={() => setTab('open')}
                className="rounded-xl bg-forest-900 px-4 py-2.5 text-xs font-bold text-white"
              >
                View Open Requests
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {pickups.map((p) => (
            <div key={p.id} className="rounded-2xl border border-cream-200 bg-white p-5 shadow-sm space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="space-y-2.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={p.status} />
                    {p.isDemo && <DemoBadge />}
                    <span className="text-xs text-stone-500">
                      Window: {formatDateTime(p.pickupWindowStart)} – {formatDateTime(p.pickupWindowEnd)}
                    </span>
                  </div>

                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-lg font-bold text-forest-950">
                        {p.donation?.title || 'Pickup Task'}
                      </h3>
                      <p className="text-sm font-semibold text-forest-800">
                        {p.requestedQuantity} {p.donation?.unit || 'units'}
                      </p>
                    </div>
                    <ReadAloudButton
                      text={`Pickup task: ${p.donation?.title}. Collect ${p.requestedQuantity} ${p.donation?.unit} from ${p.donor.name} at ${p.donation?.pickupAddress}. Deliver to ${p.ngo.name} at ${p.ngo.address}.`}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                    {/* Pickup From */}
                    <div className="rounded-xl border border-cream-200 bg-cream-50 p-3.5 text-xs space-y-1">
                      <p className="font-bold uppercase tracking-wider text-forest-800 text-[10px]">
                        1. Collect From (Donor)
                      </p>
                      <p className="font-bold text-forest-950 text-sm">{p.donor.name}</p>
                      <p className="flex items-start gap-1.5 text-stone-600">
                        <MapPin className="w-3.5 h-3.5 text-forest-700 shrink-0 mt-0.5" />
                        <span>{p.donation?.pickupAddress}</span>
                      </p>
                      {p.donor.phone && (
                        <p className="flex items-center gap-1.5 text-forest-900 font-medium">
                          <Phone className="w-3.5 h-3.5" />
                          {p.donor.phone}
                        </p>
                      )}
                      {p.donation?.instructions && (
                        <p className="text-stone-600 italic pt-1">Note: {p.donation.instructions}</p>
                      )}
                      <a
                        href={getGoogleMapsUrl(
                          p.donation?.location?.lat,
                          p.donation?.location?.lng,
                          p.donation?.pickupAddress
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-forest-900 font-bold hover:underline"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        Open Map Route
                      </a>
                    </div>

                    {/* Deliver To */}
                    <div className="rounded-xl border border-cream-200 bg-forest-50/60 p-3.5 text-xs space-y-1">
                      <p className="font-bold uppercase tracking-wider text-forest-800 text-[10px]">
                        2. Deliver To (Recipient NGO)
                      </p>
                      <p className="font-bold text-forest-950 text-sm">{p.ngo.name}</p>
                      <p className="flex items-start gap-1.5 text-stone-600">
                        <MapPin className="w-3.5 h-3.5 text-forest-700 shrink-0 mt-0.5" />
                        <span>{p.ngo.address}</span>
                      </p>
                      {p.ngo.phone && (
                        <p className="flex items-center gap-1.5 text-forest-900 font-medium">
                          <Phone className="w-3.5 h-3.5" />
                          {p.ngo.phone}
                        </p>
                      )}
                      <a
                        href={getGoogleMapsUrl(p.ngo.location?.lat, p.ngo.location?.lng, p.ngo.address)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-forest-900 font-bold hover:underline"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        Open NGO Route
                      </a>
                    </div>
                  </div>

                  {p.pickupNotes && (
                    <p className="text-xs text-stone-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                      <strong>Pickup Instructions:</strong> {p.pickupNotes}
                    </p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex flex-col gap-2 shrink-0 lg:w-52">
                  {p.status === 'pickup_assigned' && (
                    <button
                      type="button"
                      onClick={() => markPickedUp.mutate(p.id)}
                      disabled={markPickedUp.isPending}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-forest-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-forest-800 disabled:opacity-60 transition"
                    >
                      <PackageCheck className="w-4 h-4 text-lime-300" />
                      {t('mark_picked_up')}
                    </button>
                  )}

                  {['pickup_assigned', 'picked_up'].includes(p.status) && (
                    <button
                      type="button"
                      onClick={() =>
                        setScanTarget({ requestId: p.requestId, title: p.donation?.title || 'Handover' })
                      }
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-lime-200 px-4 py-2.5 text-xs font-bold text-forest-950 hover:bg-lime-300 transition"
                    >
                      <QrCode className="w-4 h-4" />
                      {t('verify_handover')}
                    </button>
                  )}

                  {p.status === 'delivered' && (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2.5 text-center text-xs font-semibold text-emerald-800">
                      Delivered {p.deliveredAt ? formatDateTime(p.deliveredAt) : ''}
                    </div>
                  )}
                </div>
              </div>

              <WorkflowTimeline status={p.status} />
            </div>
          ))}
        </div>
      )}

      <QrScannerModal
        open={Boolean(scanTarget)}
        onClose={() => setScanTarget(null)}
        requestId={scanTarget?.requestId}
        donationTitle={scanTarget?.title}
        onVerified={() => {
          queryClient.invalidateQueries({ queryKey: ['my-pickups'] });
          queryClient.invalidateQueries({ queryKey: ['my-requests'] });
          queryClient.invalidateQueries({ queryKey: ['public-stats'] });
        }}
      />
    </DashboardLayout>
  );
}
