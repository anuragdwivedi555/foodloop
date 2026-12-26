import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Search,
  List,
  Map as MapIcon,
  Clock,
  MapPin,
  LocateFixed,
  AlertTriangle,
  Utensils,
} from 'lucide-react';
import { PublicLayout } from '../layouts/PublicLayout';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { FoodMap } from '../components/maps/FoodMap';
import { Modal } from '../components/ui/Modal';
import { StatusBadge, DemoBadge } from '../components/ui/StatusBadge';
import { VoiceSearchButton, ReadAloudButton } from '../components/ui/VoiceControls';
import { CardSkeleton, EmptyState } from '../components/ui/EmptyState';
import { api } from '../services/api';
import { Donation, GeoPoint } from '../types';
import { CATEGORY_LABELS, formatDateTime, formatRelativeDeadline } from '../utils/format';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useToast } from '../contexts/ToastContext';

export function FoodDiscoveryView({ embedded = false }: { embedded?: boolean }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [dietary, setDietary] = useState('all');
  const [deadlineHours, setDeadlineHours] = useState('');
  const [minQty, setMinQty] = useState('');
  const [userLocation, setUserLocation] = useState<GeoPoint | null>(null);
  const [radiusKm, setRadiusKm] = useState('');
  const [selected, setSelected] = useState<Donation | null>(null);
  const [reqQty, setReqQty] = useState('');
  const [reqMsg, setReqMsg] = useState('');

  const queryParams = new URLSearchParams();
  if (search.trim()) queryParams.set('search', search.trim());
  if (category !== 'all') queryParams.set('category', category);
  if (dietary !== 'all') queryParams.set('dietary', dietary);
  if (deadlineHours) queryParams.set('deadlineHours', deadlineHours);
  if (minQty) queryParams.set('minQty', minQty);
  if (userLocation && radiusKm) {
    queryParams.set('lat', String(userLocation.lat));
    queryParams.set('lng', String(userLocation.lng));
    queryParams.set('radiusKm', radiusKm);
  }

  const { data: donations = [], isLoading } = useQuery({
    queryKey: ['donations-explore', queryParams.toString()],
    queryFn: async () => {
      const res = await api.get<Donation[]>(`/donations?${queryParams.toString()}`);
      return res.data;
    },
  });

  const requestMutation = useMutation({
    mutationFn: ({ id, qty, message }: { id: string; qty: number; message: string }) =>
      api.post(`/donations/${id}/requests`, { requestedQuantity: qty, message }),
    onSuccess: () => {
      showToast('Food request sent to donor!', 'success');
      setSelected(null);
      setReqQty('');
      setReqMsg('');
      queryClient.invalidateQueries({ queryKey: ['donations-explore'] });
      queryClient.invalidateQueries({ queryKey: ['my-requests'] });
    },
    onError: (err: any) => {
      showToast(err?.message || 'Could not submit request.', 'error');
    },
  });

  const handleUseLocation = () => {
    if (!('geolocation' in navigator)) {
      showToast('Geolocation is not available in this browser.', 'info');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        if (!radiusKm) setRadiusKm('15');
        showToast('Location enabled for nearby filtering.', 'success');
      },
      () => {
        showToast('Location permission denied. Showing all local listings instead.', 'info');
      },
      { timeout: 8000 }
    );
  };

  const openDetails = (d: Donation) => {
    setSelected(d);
    setReqQty(String(Math.min(10, d.remainingQuantity)));
    setReqMsg('');
  };

  const content = (
    <div className="space-y-6">
      {/* Filters Bar */}
      <div className="rounded-2xl border border-cream-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1 flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('search_placeholder')}
                className="w-full rounded-xl border border-cream-200 bg-cream-50/50 pl-10 pr-4 py-2.5 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
              />
            </div>
            <VoiceSearchButton onTranscript={(text) => setSearch(text)} />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleUseLocation}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                userLocation
                  ? 'border-forest-800 bg-forest-50 text-forest-900'
                  : 'border-cream-200 bg-white text-stone-700 hover:bg-cream-100'
              }`}
            >
              <LocateFixed className="w-4 h-4" />
              <span className="hidden sm:inline">{userLocation ? 'Located' : 'Near Me'}</span>
            </button>
            <div className="inline-flex rounded-xl border border-cream-200 bg-cream-100 p-1">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'list' ? 'bg-white text-forest-900 shadow-sm' : 'text-stone-600'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                {t('list_view')}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'map' ? 'bg-white text-forest-900 shadow-sm' : 'text-stone-600'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                {t('map_view')}
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2.5">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by category"
            className="rounded-xl border border-cream-200 bg-cream-50/50 px-3 py-2 text-xs font-medium text-forest-900"
          >
            <option value="all">All Categories</option>
            {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>

          <select
            value={dietary}
            onChange={(e) => setDietary(e.target.value)}
            aria-label="Filter by dietary preference"
            className="rounded-xl border border-cream-200 bg-cream-50/50 px-3 py-2 text-xs font-medium text-forest-900"
          >
            <option value="all">Any Dietary</option>
            <option value="vegetarian">Vegetarian</option>
            <option value="vegan">Vegan</option>
            <option value="gluten_free">Gluten-Free</option>
            <option value="halal">Halal</option>
          </select>

          <select
            value={deadlineHours}
            onChange={(e) => setDeadlineHours(e.target.value)}
            aria-label="Filter by deadline"
            className="rounded-xl border border-cream-200 bg-cream-50/50 px-3 py-2 text-xs font-medium text-forest-900"
          >
            <option value="">Any Deadline</option>
            <option value="3">Within 3 hours</option>
            <option value="6">Within 6 hours</option>
            <option value="12">Within 12 hours</option>
            <option value="24">Within 24 hours</option>
          </select>

          <input
            type="number"
            min="1"
            value={minQty}
            onChange={(e) => setMinQty(e.target.value)}
            placeholder="Min qty (e.g. 10)"
            className="rounded-xl border border-cream-200 bg-cream-50/50 px-3 py-2 text-xs text-forest-900"
          />

          {userLocation && (
            <select
              value={radiusKm}
              onChange={(e) => setRadiusKm(e.target.value)}
              aria-label="Filter by radius"
              className="rounded-xl border border-cream-200 bg-cream-50/50 px-3 py-2 text-xs font-medium text-forest-900"
            >
              <option value="">Any distance</option>
              <option value="5">Within 5 km</option>
              <option value="15">Within 15 km</option>
              <option value="30">Within 30 km</option>
            </select>
          )}
        </div>
      </div>

      {/* Results */}
      {isLoading ? (
        <CardSkeleton count={6} />
      ) : donations.length === 0 ? (
        <EmptyState
          icon={Utensils}
          title="No matching surplus food right now"
          description="Try widening your search filters, removing distance constraints, or checking back shortly as donors post new listings."
        />
      ) : viewMode === 'map' ? (
        <FoodMap donations={donations} userLocation={userLocation} onSelectDonation={openDetails} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {donations.map((d) => {
            const deadline = formatRelativeDeadline(d.collectionDeadline);
            return (
              <article
                key={d.id}
                className="group rounded-2xl border border-cream-200 bg-white overflow-hidden shadow-[0_2px_12px_rgba(20,58,42,0.03)] hover:shadow-[0_10px_28px_rgba(20,58,42,0.08)] transition flex flex-col"
              >
                <div className="relative h-40 bg-forest-50 overflow-hidden">
                  {d.imageUrl ? (
                    <img
                      src={d.imageUrl}
                      alt={d.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-forest-700/60 gap-1">
                      <Utensils className="w-8 h-8" />
                      <span className="text-xs font-medium">{CATEGORY_LABELS[d.category]}</span>
                    </div>
                  )}
                  <div className="absolute top-3 left-3 flex items-center gap-1.5 flex-wrap">
                    <StatusBadge status={d.status} />
                    {d.isDemo && <DemoBadge label={t('demo_badge')} />}
                  </div>
                  <div className="absolute bottom-3 right-3 rounded-lg bg-forest-950/85 backdrop-blur px-2.5 py-1 text-xs font-bold text-lime-300">
                    {d.remainingQuantity} {d.unit} left
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-forest-700">
                    {CATEGORY_LABELS[d.category]} • {d.donorName}
                  </p>
                  <h3 className="mt-1 font-display text-base font-bold text-forest-950 leading-snug line-clamp-2">
                    {d.title}
                  </h3>
                  <p className="mt-1.5 text-xs text-stone-600 line-clamp-2">{d.description}</p>

                  <div className="mt-4 space-y-1.5 text-xs text-stone-600">
                    <p className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-forest-700 shrink-0" />
                      <span className="truncate">{d.area}, {d.city} {!d.location && '(no pin)'}</span>
                    </p>
                    <p className={`flex items-center gap-1.5 font-semibold ${deadline.urgent ? 'text-amber-700' : 'text-stone-600'}`}>
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>{deadline.text}</span>
                    </p>
                  </div>

                  {d.dietaryTags.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1">
                      {d.dietaryTags.map((tag) => (
                        <span key={tag} className="rounded-md bg-forest-50 px-2 py-0.5 text-[10px] font-semibold text-forest-800 capitalize">
                          {tag.replace('_', ' ')}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-auto pt-4 flex items-center justify-between gap-2">
                    {d.myRequest ? (
                      <span className="text-xs font-semibold text-forest-800">
                        Requested ({d.myRequest.requestedQuantity} {d.unit})
                      </span>
                    ) : (
                      <ReadAloudButton text={`${d.title}. ${d.remainingQuantity} ${d.unit} available in ${d.area}. ${d.description}`} />
                    )}
                    <button
                      type="button"
                      onClick={() => openDetails(d)}
                      className="rounded-xl bg-forest-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-forest-800 transition"
                    >
                      {user?.role === 'ngo' && !d.myRequest ? t('request_food') : 'View Details'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Detail & Request Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.title || ''}
        subtitle={selected ? `${selected.donorName} • ${CATEGORY_LABELS[selected.category]}` : ''}
        maxWidthClass="max-w-xl"
      >
        {selected && (
          <div className="space-y-5">
            {selected.imageUrl && (
              <img
                src={selected.imageUrl}
                alt={selected.title}
                className="w-full h-48 object-cover rounded-xl border border-cream-200"
              />
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <StatusBadge status={selected.status} />
                {selected.isDemo && <DemoBadge />}
              </div>
              <ReadAloudButton
                text={`${selected.title}. ${selected.description}. Available quantity ${selected.remainingQuantity} ${selected.unit}. Collect before ${formatDateTime(selected.collectionDeadline)}.`}
              />
            </div>

            <p className="text-sm text-stone-700 leading-relaxed">{selected.description}</p>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-cream-200 bg-cream-50 p-4 text-xs">
              <div>
                <p className="text-stone-500 font-medium">Available Quantity</p>
                <p className="font-bold text-forest-900 text-sm mt-0.5">
                  {selected.remainingQuantity} / {selected.quantity} {selected.unit}
                </p>
              </div>
              <div>
                <p className="text-stone-500 font-medium">Collection Deadline</p>
                <p className="font-bold text-forest-900 text-sm mt-0.5">
                  {formatDateTime(selected.collectionDeadline)}
                </p>
              </div>
              <div>
                <p className="text-stone-500 font-medium">Prepared At</p>
                <p className="font-semibold text-stone-800 mt-0.5">{formatDateTime(selected.preparedAt)}</p>
              </div>
              <div>
                <p className="text-stone-500 font-medium">Best Before</p>
                <p className="font-semibold text-stone-800 mt-0.5">{formatDateTime(selected.bestBeforeAt)}</p>
              </div>
            </div>

            <div className="space-y-2 text-xs text-stone-700">
              <p className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-forest-800 shrink-0 mt-0.5" />
                <span><strong>Pickup Area:</strong> {selected.pickupAddress}</span>
              </p>
              {selected.allergens.length > 0 && (
                <p className="flex items-start gap-2 text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span><strong>Allergens:</strong> {selected.allergens.join(', ')}</span>
                </p>
              )}
            </div>

            {/* Role-aware Request Form */}
            {user?.role === 'ngo' ? (
              user.verificationStatus !== 'approved' ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                  Only <strong>admin-approved NGOs</strong> can submit food requests. Your account is currently{' '}
                  <strong>{user.verificationStatus}</strong>.
                </div>
              ) : selected.myRequest ? (
                <div className="rounded-xl border border-forest-100 bg-forest-50 p-4 text-sm text-forest-900">
                  You already have a request for <strong>{selected.myRequest.requestedQuantity} {selected.unit}</strong>{' '}
                  (Status: <StatusBadge status={selected.myRequest.status} />).
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const qty = Number(reqQty);
                    if (!qty || qty <= 0 || qty > selected.remainingQuantity) {
                      showToast(`Enter a quantity between 1 and ${selected.remainingQuantity}.`, 'error');
                      return;
                    }
                    requestMutation.mutate({ id: selected.id, qty, message: reqMsg });
                  }}
                  className="pt-4 border-t border-cream-200 space-y-3"
                >
                  <h4 className="font-display text-sm font-bold text-forest-900">Request Surplus Food</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        Quantity ({selected.unit})
                      </label>
                      <input
                        type="number"
                        step="any"
                        min="1"
                        max={selected.remainingQuantity}
                        required
                        value={reqQty}
                        onChange={(e) => setReqQty(e.target.value)}
                        className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-sm font-semibold focus:border-forest-800 focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        Message to Donor
                      </label>
                      <input
                        type="text"
                        value={reqMsg}
                        onChange={(e) => setReqMsg(e.target.value)}
                        placeholder="e.g. We can send a volunteer within 30 min"
                        className="w-full rounded-xl border border-cream-200 bg-cream-50 px-3 py-2 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={requestMutation.isPending}
                    className="w-full rounded-xl bg-forest-900 py-2.5 text-sm font-bold text-white hover:bg-forest-800 disabled:opacity-60 transition"
                  >
                    {requestMutation.isPending ? 'Submitting request...' : 'Submit Food Request'}
                  </button>
                </form>
              )
            ) : !user ? (
              <div className="rounded-xl border border-cream-200 bg-cream-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-stone-700">
                  Are you a verified NGO looking to request this food?
                </p>
                <Link
                  to="/login"
                  className="shrink-0 rounded-xl bg-forest-900 px-4 py-2 text-xs font-bold text-white hover:bg-forest-800 text-center"
                >
                  Sign In to Request
                </Link>
              </div>
            ) : null}
          </div>
        )}
      </Modal>
    </div>
  );

  if (embedded) return content;

  if (user) {
    return (
      <DashboardLayout
        title="Live Food Map & Discovery"
        subtitle="Browse active, non-expired surplus food listings across the local area."
      >
        {content}
      </DashboardLayout>
    );
  }

  return (
    <PublicLayout>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-forest-950">
            Explore Available Surplus Food
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Public view shows approximate neighbourhood areas. Exact pickup gates and donor phone numbers unlock only after an NGO request is accepted.
          </p>
        </div>
        {content}
      </div>
    </PublicLayout>
  );
}

export function ExplorePage() {
  return <FoodDiscoveryView embedded={false} />;
}
