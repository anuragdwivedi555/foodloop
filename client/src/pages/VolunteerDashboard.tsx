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
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { StatCard, EmptyState, CardSkeleton } from '../components/ui/EmptyState';
import { StatusBadge, DemoBadge } from '../components/ui/StatusBadge';
import { WorkflowTimeline } from '../components/ui/WorkflowTimeline';
import { QrScannerModal } from '../components/qr/QrScannerModal';
import { ReadAloudButton } from '../components/ui/VoiceControls';
import { api } from '../services/api';
import { PickupTask } from '../types';
import { formatDateTime, getGoogleMapsUrl } from '../utils/format';
import { useToast } from '../contexts/ToastContext';
import { useLanguage } from '../contexts/LanguageContext';

export function VolunteerDashboard() {
  const { showToast } = useToast();
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [scanTarget, setScanTarget] = useState<{ requestId: string; title: string } | null>(null);

  const { data: pickups = [], isLoading } = useQuery({
    queryKey: ['my-pickups'],
    queryFn: async () => (await api.get<PickupTask[]>('/pickups/my')).data,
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

  return (
    <DashboardLayout
      title={t('volunteer_title')}
      subtitle="View pickups assigned specifically to you, collect food safely, and complete handover using QR or manual code verification."
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Assigned Pickups" value={assigned} icon={Clock} accent="sky" />
        <StatCard label="In Transit" value={inTransit} icon={Truck} accent="amber" />
        <StatCard label="Completed Deliveries" value={completed} icon={CheckCircle2} accent="forest" />
      </div>

      {isLoading ? (
        <CardSkeleton count={2} />
      ) : pickups.length === 0 ? (
        <EmptyState
          icon={Truck}
          title="No pickup tasks assigned yet"
          description="Only tasks assigned to you by donors or administrators appear here. Once assigned, you’ll see pickup details, route links, and QR verification."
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
