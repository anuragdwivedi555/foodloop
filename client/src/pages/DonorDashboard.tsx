import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Plus,
  Package,
  Clock,
  CheckCircle2,
  Inbox,
  QrCode,
  UserCheck,
  XCircle,
  Upload,
  LocateFixed,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { StatCard, EmptyState, CardSkeleton } from '../components/ui/EmptyState';
import { StatusBadge, DemoBadge } from '../components/ui/StatusBadge';
import { WorkflowTimeline } from '../components/ui/WorkflowTimeline';
import { Modal } from '../components/ui/Modal';
import { QrDisplayModal } from '../components/qr/QrDisplayModal';
import { api } from '../services/api';
import { ApprovedVolunteer, Donation, FoodRequestItem } from '../types';
import {
  CATEGORY_LABELS,
  compressImageFile,
  formatDateTime,
  toDateTimeLocalValue,
} from '../utils/format';
import { useToast } from '../contexts/ToastContext';
import { useLanguage } from '../contexts/LanguageContext';

const donationFormSchema = z.object({
  title: z.string().min(3, 'Food name is required'),
  description: z.string().min(10, 'Add a brief description (10+ characters)'),
  category: z.enum(['cooked_meals', 'bakery', 'produce', 'dairy', 'packaged', 'beverages', 'mixed']),
  quantity: z.coerce.number().positive('Quantity must be greater than 0'),
  unit: z.enum(['meals', 'kg', 'packs', 'boxes', 'liters', 'trays']),
  preparedAt: z.string().min(1, 'Required'),
  bestBeforeAt: z.string().min(1, 'Required'),
  collectionDeadline: z.string().min(1, 'Required'),
  pickupAddress: z.string().min(5, 'Pickup address is required'),
  area: z.string().optional(),
  city: z.string().optional(),
  latitude: z.string().optional(),
  longitude: z.string().optional(),
  allergensText: z.string().optional(),
  instructions: z.string().optional(),
  foodSafetyDeclared: z.literal(true, {
    errorMap: () => ({ message: 'Confirm the food-safety declaration to publish.' }),
  }),
});

type DonationFormValues = z.infer<typeof donationFormSchema>;

const DIETARY_OPTIONS = ['vegetarian', 'vegan', 'gluten_free', 'halal', 'nut_free', 'non_vegetarian'];

export function DonorDashboard() {
  const { showToast } = useToast();
  const { t } = useLanguage();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'requests' | 'listings'>('requests');
  const [createOpen, setCreateOpen] = useState(false);
  const [dietaryTags, setDietaryTags] = useState<string[]>(['vegetarian']);
  const [imageDataUrl, setImageDataUrl] = useState<string>('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [assignTarget, setAssignTarget] = useState<FoodRequestItem | null>(null);
  const [selectedVolId, setSelectedVolId] = useState('');
  const [pickupNotes, setPickupNotes] = useState('');
  const [qrTarget, setQrTarget] = useState<{ requestId: string; title: string } | null>(null);

  const now = new Date();
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<DonationFormValues>({
    resolver: zodResolver(donationFormSchema),
    defaultValues: {
      category: 'cooked_meals',
      unit: 'meals',
      city: 'Bengaluru',
      preparedAt: toDateTimeLocalValue(new Date(now.getTime() - 30 * 60000)),
      collectionDeadline: toDateTimeLocalValue(new Date(now.getTime() + 4 * 3600000)),
      bestBeforeAt: toDateTimeLocalValue(new Date(now.getTime() + 6 * 3600000)),
      foodSafetyDeclared: false as any,
    },
  });

  const { data: summary } = useQuery({
    queryKey: ['donor-summary'],
    queryFn: async () => (await api.get('/donations/donor/summary')).data,
  });

  const { data: myDonations = [], isLoading: loadingDonations } = useQuery({
    queryKey: ['donor-donations'],
    queryFn: async () => (await api.get<Donation[]>('/donations?mine=true&limit=50')).data,
  });

  const { data: requests = [], isLoading: loadingRequests } = useQuery({
    queryKey: ['my-requests', 'donor'],
    queryFn: async () => (await api.get<FoodRequestItem[]>('/requests/my')).data,
  });

  const { data: volunteers = [] } = useQuery({
    queryKey: ['approved-volunteers'],
    queryFn: async () => (await api.get<ApprovedVolunteer[]>('/volunteers/approved')).data,
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['donor-summary'] });
    queryClient.invalidateQueries({ queryKey: ['donor-donations'] });
    queryClient.invalidateQueries({ queryKey: ['my-requests'] });
    queryClient.invalidateQueries({ queryKey: ['donations-explore'] });
    queryClient.invalidateQueries({ queryKey: ['public-stats'] });
  };

  const decisionMutation = useMutation({
    mutationFn: ({ id, decision, note }: { id: string; decision: 'accept' | 'reject'; note?: string }) =>
      api.patch(`/requests/${id}/decision`, { decision, note }),
    onSuccess: (_res, vars) => {
      showToast(vars.decision === 'accept' ? 'Request accepted & quantity reserved!' : 'Request declined.', 'success');
      invalidateAll();
    },
    onError: (err: any) => showToast(err?.message || 'Action failed.', 'error'),
  });

  const assignMutation = useMutation({
    mutationFn: ({ requestId, volunteerId, notes }: { requestId: string; volunteerId: string; notes: string }) =>
      api.post(`/requests/${requestId}/assign-volunteer`, { volunteerId, pickupNotes: notes }),
    onSuccess: () => {
      showToast('Volunteer assigned to pickup!', 'success');
      setAssignTarget(null);
      setSelectedVolId('');
      setPickupNotes('');
      invalidateAll();
    },
    onError: (err: any) => showToast(err?.message || 'Failed to assign volunteer.', 'error'),
  });

  const closeDonationMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/donations/${id}`, { status: 'cancelled' }),
    onSuccess: () => {
      showToast('Listing closed.', 'info');
      invalidateAll();
    },
    onError: (err: any) => showToast(err?.message || 'Unable to close listing.', 'error'),
  });

  const onCreateDonation = async (values: DonationFormValues) => {
    try {
      const allergens = (values.allergensText || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const lat = values.latitude?.trim() ? Number(values.latitude) : null;
      const lng = values.longitude?.trim() ? Number(values.longitude) : null;

      await api.post('/donations', {
        title: values.title,
        description: values.description,
        category: values.category,
        quantity: values.quantity,
        unit: values.unit,
        preparedAt: new Date(values.preparedAt).toISOString(),
        bestBeforeAt: new Date(values.bestBeforeAt).toISOString(),
        collectionDeadline: new Date(values.collectionDeadline).toISOString(),
        pickupAddress: values.pickupAddress,
        area: values.area || '',
        city: values.city || 'Bengaluru',
        latitude: Number.isFinite(lat) ? lat : null,
        longitude: Number.isFinite(lng) ? lng : null,
        imageUrl: imageDataUrl || undefined,
        dietaryTags,
        allergens,
        instructions: values.instructions || '',
        foodSafetyDeclared: values.foodSafetyDeclared,
      });

      showToast('Food donation published successfully!', 'success');
      setCreateOpen(false);
      reset();
      setImageDataUrl('');
      invalidateAll();
    } catch (err: any) {
      showToast(err?.message || 'Failed to create donation.', 'error');
    }
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const compressed = await compressImageFile(file);
      const uploaded = await api.post<{ url: string; provider: string }>('/uploads/image', {
        dataUrl: compressed,
      });
      setImageDataUrl(uploaded.data.url);
      showToast(
        uploaded.data.provider === 'cloudinary'
          ? 'Image uploaded to Cloudinary!'
          : 'Image compressed and attached.',
        'success'
      );
    } catch (err: any) {
      showToast(err?.message || 'Could not upload image file.', 'error');
    } finally {
      setUploadingImage(false);
    }
  };

  const fillCurrentCoords = () => {
    if (!('geolocation' in navigator)) {
      showToast('Geolocation not supported.', 'info');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setValue('latitude', pos.coords.latitude.toFixed(5));
        setValue('longitude', pos.coords.longitude.toFixed(5));
        showToast('Current coordinates attached.', 'success');
      },
      () => showToast('Location permission denied. You can leave coordinates empty.', 'info')
    );
  };

  return (
    <DashboardLayout
      title={t('donor_title')}
      subtitle="Publish surplus food, approve NGO requests, assign verified volunteers, and track handovers."
      headerAction={
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-forest-900 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-forest-800 transition"
        >
          <Plus className="w-4 h-4" />
          {t('create_donation')}
        </button>
      }
    >
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Donations" value={summary?.totalDonations ?? 0} icon={Package} accent="forest" />
        <StatCard label="Active Listings" value={summary?.activeDonations ?? 0} icon={Clock} accent="lime" />
        <StatCard label="Pending Requests" value={summary?.pendingRequests ?? 0} icon={Inbox} accent="amber" />
        <StatCard label="Completed Handovers" value={summary?.completedHandovers ?? 0} icon={CheckCircle2} accent="sky" />
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-cream-200 pb-2">
        <button
          type="button"
          onClick={() => setTab('requests')}
          className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
            tab === 'requests' ? 'bg-forest-900 text-white' : 'text-stone-600 hover:bg-cream-100'
          }`}
        >
          NGO Requests ({requests.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('listings')}
          className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
            tab === 'listings' ? 'bg-forest-900 text-white' : 'text-stone-600 hover:bg-cream-100'
          }`}
        >
          My Listings ({myDonations.length})
        </button>
      </div>

      {tab === 'requests' ? (
        loadingRequests ? (
          <CardSkeleton count={2} />
        ) : requests.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title="No NGO requests yet"
            description="When verified NGOs request your available food listings, they will appear here for approval and pickup coordination."
            action={
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="rounded-xl bg-forest-900 px-4 py-2.5 text-sm font-bold text-white"
              >
                Create Donation
              </button>
            }
          />
        ) : (
          <div className="space-y-4">
            {requests.map((r) => (
              <div key={r.id} className="rounded-2xl border border-cream-200 bg-white p-5 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={r.status} />
                      {r.isDemo && <DemoBadge />}
                      <span className="text-xs text-stone-400">{formatDateTime(r.createdAt)}</span>
                    </div>
                    <h3 className="font-display text-base font-bold text-forest-950">
                      {r.donation?.title || 'Donation'}
                    </h3>
                    <p className="text-sm text-stone-600">
                      <strong className="text-forest-900">{r.ngo.name}</strong> requested{' '}
                      <strong className="text-forest-900">
                        {r.requestedQuantity} {r.donation?.unit || 'units'}
                      </strong>
                    </p>
                    {r.message && (
                      <p className="text-xs text-stone-600 italic bg-cream-50 border border-cream-200 rounded-lg px-3 py-2 mt-1">
                        “{r.message}”
                      </p>
                    )}
                    {r.pickup?.volunteer && (
                      <p className="text-xs text-sky-800 font-medium pt-1">
                        Assigned Volunteer: <strong>{r.pickup.volunteer.name}</strong> ({r.pickup.volunteer.vehicleInfo})
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {r.status === 'requested' && (
                      <>
                        <button
                          type="button"
                          onClick={() => decisionMutation.mutate({ id: r.id, decision: 'accept' })}
                          disabled={decisionMutation.isPending}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-forest-900 px-4 py-2 text-xs font-bold text-white hover:bg-forest-800 transition"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {t('accept')}
                        </button>
                        <button
                          type="button"
                          onClick={() => decisionMutation.mutate({ id: r.id, decision: 'reject', note: 'Unable to fulfil this request' })}
                          disabled={decisionMutation.isPending}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 transition"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          {t('reject')}
                        </button>
                      </>
                    )}
                    {['accepted', 'pickup_assigned'].includes(r.status) && (
                      <button
                        type="button"
                        onClick={() => {
                          setAssignTarget(r);
                          setSelectedVolId(r.pickup?.volunteer?.id || volunteers[0]?.id || '');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-forest-900/20 bg-forest-50 px-3.5 py-2 text-xs font-bold text-forest-900 hover:bg-forest-100 transition"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        {r.pickup?.volunteer ? 'Reassign' : t('assign_volunteer')}
                      </button>
                    )}
                    {['accepted', 'pickup_assigned', 'picked_up'].includes(r.status) && (
                      <button
                        type="button"
                        onClick={() => setQrTarget({ requestId: r.id, title: r.donation?.title || 'Handover' })}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-lime-200 px-3.5 py-2 text-xs font-bold text-forest-950 hover:bg-lime-300 transition"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        {t('qr_handover')}
                      </button>
                    )}
                  </div>
                </div>

                <WorkflowTimeline status={r.status} />
              </div>
            ))}
          </div>
        )
      ) : loadingDonations ? (
        <CardSkeleton count={3} />
      ) : myDonations.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No donations published yet"
          description="List surplus meals, bakery items, produce, or packaged goods so verified NGOs nearby can collect them before expiry."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {myDonations.map((d) => (
            <div key={d.id} className="rounded-2xl border border-cream-200 bg-white overflow-hidden shadow-sm flex flex-col">
              {d.imageUrl && <img src={d.imageUrl} alt={d.title} className="h-36 w-full object-cover" />}
              <div className="p-5 flex-1 flex flex-col space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <StatusBadge status={d.status} />
                  {d.isDemo && <DemoBadge />}
                </div>
                <h3 className="font-display text-base font-bold text-forest-950">{d.title}</h3>
                <p className="text-xs text-stone-500">
                  {CATEGORY_LABELS[d.category]} • Remaining:{' '}
                  <strong className="text-forest-900">
                    {d.remainingQuantity} / {d.quantity} {d.unit}
                  </strong>
                </p>
                <p className="text-xs text-stone-500">Deadline: {formatDateTime(d.collectionDeadline)}</p>
                <div className="pt-2 mt-auto flex items-center justify-end gap-2">
                  {['available', 'requested'].includes(d.status) && (
                    <button
                      type="button"
                      onClick={() => closeDonationMutation.mutate(d.id)}
                      className="rounded-lg border border-cream-200 px-3 py-1.5 text-xs font-semibold text-stone-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition"
                    >
                      Close Listing
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Donation Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Publish Surplus Food Donation"
        subtitle="Provide accurate quantities, safe collection deadlines, and allergen details."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSubmit(onCreateDonation)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-forest-900 mb-1">Food Name *</label>
              <input
                type="text"
                {...register('title')}
                placeholder="e.g. Fresh Vegetable Pulao & Dal Trays"
                className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
              />
              {errors.title && <p className="text-xs text-rose-600 mt-1">{errors.title.message}</p>}
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-forest-900 mb-1">Description *</label>
              <textarea
                rows={2}
                {...register('description')}
                placeholder="Describe packaging, spice level, storage temperature, and contents..."
                className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
              />
              {errors.description && <p className="text-xs text-rose-600 mt-1">{errors.description.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-forest-900 mb-1">Food Category *</label>
              <select
                {...register('category')}
                className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2.5 text-sm"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-forest-900 mb-1">Quantity *</label>
                <input
                  type="number"
                  step="any"
                  min="1"
                  {...register('quantity')}
                  placeholder="30"
                  className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3 py-2.5 text-sm"
                />
                {errors.quantity && <p className="text-xs text-rose-600 mt-1">{errors.quantity.message}</p>}
              </div>
              <div>
                <label className="block text-xs font-semibold text-forest-900 mb-1">Unit *</label>
                <select
                  {...register('unit')}
                  className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3 py-2.5 text-sm"
                >
                  <option value="meals">meals</option>
                  <option value="kg">kg</option>
                  <option value="packs">packs</option>
                  <option value="boxes">boxes</option>
                  <option value="trays">trays</option>
                  <option value="liters">liters</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-forest-900 mb-1">Prepared / Available At *</label>
              <input type="datetime-local" {...register('preparedAt')} className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-forest-900 mb-1">Safe Collection Deadline *</label>
              <input type="datetime-local" {...register('collectionDeadline')} className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3 py-2 text-sm" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-forest-900 mb-1">Best-Before Time *</label>
              <input type="datetime-local" {...register('bestBeforeAt')} className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3 py-2 text-sm" />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-forest-900 mb-1">Pickup Address (exact gate shown only after acceptance) *</label>
              <input
                type="text"
                {...register('pickupAddress')}
                placeholder="Street, building, rear service gate..."
                className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2.5 text-sm"
              />
              {errors.pickupAddress && <p className="text-xs text-rose-600 mt-1">{errors.pickupAddress.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-forest-900 mb-1">Area / Locality</label>
              <input type="text" {...register('area')} placeholder="e.g. Indiranagar" className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-forest-900 mb-1">City</label>
              <input type="text" {...register('city')} className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2 text-sm" />
            </div>

            <div className="sm:col-span-2 rounded-xl border border-cream-200 bg-cream-50 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-forest-900">Optional Map Coordinates (for Leaflet pins)</span>
                <button
                  type="button"
                  onClick={fillCurrentCoords}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-forest-800 hover:underline"
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  Use current location
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="text" {...register('latitude')} placeholder="Latitude (e.g. 12.9716)" className="rounded-lg border border-cream-200 bg-white px-3 py-1.5 text-xs" />
                <input type="text" {...register('longitude')} placeholder="Longitude (e.g. 77.6412)" className="rounded-lg border border-cream-200 bg-white px-3 py-1.5 text-xs" />
              </div>
            </div>

            <div className="sm:col-span-2">
              <span className="block text-xs font-semibold text-forest-900 mb-1.5">Dietary Tags</span>
              <div className="flex flex-wrap gap-2">
                {DIETARY_OPTIONS.map((tag) => {
                  const active = dietaryTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() =>
                        setDietaryTags((prev) =>
                          prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]
                        )
                      }
                      className={`rounded-full px-3 py-1 text-xs font-semibold capitalize border transition ${
                        active
                          ? 'bg-forest-900 border-forest-900 text-white'
                          : 'bg-white border-cream-200 text-stone-600 hover:border-forest-700'
                      }`}
                    >
                      {tag.replace('_', ' ')}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-forest-900 mb-1">Allergens (comma-separated)</label>
              <input type="text" {...register('allergensText')} placeholder="dairy, gluten, nuts" className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-forest-900 mb-1">Food Image (optional)</label>
              <label className={`flex items-center justify-center gap-2 rounded-xl border border-dashed border-cream-200 bg-cream-50 px-3 py-2 text-xs font-semibold text-forest-800 cursor-pointer hover:bg-cream-100 ${uploadingImage ? 'opacity-60 pointer-events-none' : ''}`}>
                <Upload className="w-4 h-4" />
                {uploadingImage
                  ? 'Uploading...'
                  : imageDataUrl
                    ? 'Image Ready (change)'
                    : 'Upload Photo'}
                <input type="file" accept="image/*" onChange={handleImagePick} disabled={uploadingImage} className="hidden" />
              </label>
              {imageDataUrl && (
                <div className="mt-2 flex items-center gap-2">
                  <img src={imageDataUrl} alt="Uploaded preview" className="h-10 w-10 rounded-lg object-cover border border-cream-200" />
                  <button
                    type="button"
                    onClick={() => setImageDataUrl('')}
                    className="text-[11px] font-semibold text-rose-700 hover:underline"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-forest-900 mb-1">Pickup Instructions</label>
              <input type="text" {...register('instructions')} placeholder="Ask for kitchen desk, bring insulated bags..." className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2 text-sm" />
            </div>

            <div className="sm:col-span-2">
              <label className="flex items-start gap-2.5 rounded-xl border border-forest-100 bg-forest-50 p-3 text-xs text-forest-900 cursor-pointer">
                <input type="checkbox" {...register('foodSafetyDeclared')} className="mt-0.5 rounded accent-forest-900" />
                <span>
                  I declare that this surplus food has been stored hygienically, is untouched/safe for consumption at the time of listing, and allergen details above are accurate to my knowledge.
                </span>
              </label>
              {errors.foodSafetyDeclared && (
                <p className="text-xs text-rose-600 mt-1">{errors.foodSafetyDeclared.message}</p>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-xl border border-cream-200 px-4 py-2.5 text-sm font-semibold text-stone-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || uploadingImage}
              className="rounded-xl bg-forest-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-forest-800 disabled:opacity-60"
            >
              {uploadingImage ? 'Uploading image...' : isSubmitting ? 'Publishing...' : 'Publish Donation'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Assign Volunteer Modal */}
      <Modal
        open={Boolean(assignTarget)}
        onClose={() => setAssignTarget(null)}
        title="Assign Approved Volunteer"
        subtitle={assignTarget?.donation?.title}
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!assignTarget || !selectedVolId) return;
            assignMutation.mutate({
              requestId: assignTarget.id,
              volunteerId: selectedVolId,
              notes: pickupNotes,
            });
          }}
          className="space-y-4"
        >
          {volunteers.length === 0 ? (
            <p className="text-sm text-stone-600">No approved volunteers available right now.</p>
          ) : (
            <>
              <div>
                <label className="block text-xs font-semibold text-forest-900 mb-1">Select Volunteer *</label>
                <select
                  required
                  value={selectedVolId}
                  onChange={(e) => setSelectedVolId(e.target.value)}
                  className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2.5 text-sm"
                >
                  <option value="">Choose volunteer...</option>
                  {volunteers.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} — {v.serviceArea} ({v.vehicleInfo})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-forest-900 mb-1">Pickup Notes (optional)</label>
                <textarea
                  rows={2}
                  value={pickupNotes}
                  onChange={(e) => setPickupNotes(e.target.value)}
                  placeholder="Parking gate, contact person, container instructions..."
                  className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={assignMutation.isPending}
                className="w-full rounded-xl bg-forest-900 py-2.5 text-sm font-bold text-white hover:bg-forest-800 disabled:opacity-60"
              >
                {assignMutation.isPending ? 'Assigning...' : 'Confirm Assignment'}
              </button>
            </>
          )}
        </form>
      </Modal>

      <QrDisplayModal
        open={Boolean(qrTarget)}
        onClose={() => setQrTarget(null)}
        requestId={qrTarget?.requestId || null}
        donationTitle={qrTarget?.title}
      />
    </DashboardLayout>
  );
}
