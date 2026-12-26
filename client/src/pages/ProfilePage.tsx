import { useState } from 'react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useToast } from '../contexts/ToastContext';
import { api } from '../services/api';
import { VerificationBadge, DemoBadge } from '../components/ui/StatusBadge';
import { LanguageCode } from '../types';

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { language, setLanguage } = useLanguage();
  const { showToast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageCode>(user?.preferredLanguage || language);
  const [organisationName, setOrganisationName] = useState(user?.organisation?.organisationName || '');
  const [address, setAddress] = useState(user?.organisation?.address || '');
  const [area, setArea] = useState(user?.organisation?.area || '');
  const [city, setCity] = useState(user?.organisation?.city || 'Bengaluru');
  const [vehicleInfo, setVehicleInfo] = useState(user?.vehicleInfo || '');
  const [serviceArea, setServiceArea] = useState(user?.serviceArea || '');
  const [availabilityNote, setAvailabilityNote] = useState(user?.availabilityNote || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch('/profile', {
        name,
        phone,
        preferredLanguage,
        ...(user?.role === 'donor' || user?.role === 'ngo'
          ? { organisationName, address, area, city }
          : {}),
        ...(user?.role === 'volunteer' ? { vehicleInfo, serviceArea, availabilityNote } : {}),
      });
      setLanguage(preferredLanguage);
      await refreshUser();
      showToast('Profile settings saved.', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Could not update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="Profile & Settings" subtitle="Manage your account details, contact privacy, and language preference.">
      <div className="max-w-2xl rounded-2xl border border-cream-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-cream-100">
          <div>
            <p className="font-display text-lg font-bold text-forest-950">{user?.name}</p>
            <p className="text-sm text-stone-500">{user?.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-forest-50 border border-forest-100 px-3 py-1 text-xs font-bold uppercase text-forest-900">
              {user?.role}
            </span>
            {(user?.role === 'ngo' || user?.role === 'volunteer') && user?.verificationStatus && (
              <VerificationBadge status={user.verificationStatus} />
            )}
            {user?.isDemo && <DemoBadge />}
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-forest-900 mb-1">Full Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-forest-900 mb-1">Private Phone</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-forest-900 mb-1">Preferred Language</label>
            <select
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value as LanguageCode)}
              className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
            >
              <option value="en">English</option>
              <option value="kn">ಕನ್ನಡ (Kannada)</option>
              <option value="hi">हिन्दी (Hindi)</option>
            </select>
          </div>

          {(user?.role === 'donor' || user?.role === 'ngo') && (
            <div className="pt-3 border-t border-cream-100 space-y-4">
              <p className="text-xs font-bold uppercase tracking-wider text-stone-500">Organisation</p>
              <div>
                <label className="block text-xs font-semibold text-forest-900 mb-1">Organisation Name</label>
                <input
                  type="text"
                  value={organisationName}
                  onChange={(e) => setOrganisationName(e.target.value)}
                  className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-forest-900 mb-1">Area</label>
                  <input
                    type="text"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-forest-900 mb-1">City</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-forest-900 mb-1">Full Address (private)</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          )}

          {user?.role === 'volunteer' && (
            <div className="pt-3 border-t border-cream-100 space-y-4">
              <p className="text-xs font-bold uppercase tracking-wider text-stone-500">Volunteer Preferences</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-forest-900 mb-1">Service Area</label>
                  <input
                    type="text"
                    value={serviceArea}
                    onChange={(e) => setServiceArea(e.target.value)}
                    className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-forest-900 mb-1">Vehicle / Transport</label>
                  <input
                    type="text"
                    value={vehicleInfo}
                    onChange={(e) => setVehicleInfo(e.target.value)}
                    className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-forest-900 mb-1">Availability</label>
                <input
                  type="text"
                  value={availabilityNote}
                  onChange={(e) => setAvailabilityNote(e.target.value)}
                  className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-forest-900 px-6 py-2.5 text-sm font-bold text-white hover:bg-forest-800 disabled:opacity-60 transition"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>
    </DashboardLayout>
  );
}
