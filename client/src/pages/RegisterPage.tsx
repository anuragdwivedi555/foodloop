import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, Building2, Users, Truck, Info, Upload, ShieldCheck, X } from 'lucide-react';
import { PublicLayout, getDashboardPath } from '../layouts/PublicLayout';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { api } from '../services/api';
import { compressImageFile } from '../utils/format';

const registerSchema = z
  .object({
    role: z.enum(['donor', 'ngo', 'volunteer']),
    name: z.string().min(2, 'Full name is required'),
    email: z.string().email('Enter a valid email address'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    phone: z
      .string()
      .trim()
      .regex(/^\d{10}$/, 'Enter a valid 10-digit phone number.'),
    organisationName: z.string().optional(),
    organisationType: z
      .enum(['restaurant', 'hotel', 'canteen', 'event_organiser', 'ngo', 'community_kitchen', 'shelter', 'other'])
      .optional(),
    registrationNumber: z.string().trim().min(5, 'Licence / verification number is required'),
    address: z.string().optional(),
    area: z.string().optional(),
    city: z.string().optional(),
    vehicleInfo: z.string().optional(),
    serviceArea: z.string().optional(),
    availabilityNote: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.role === 'donor') {
      const digitsOnly = data.registrationNumber.replace(/\s+/g, '');
      if (!/^\d{14}$/.test(digitsOnly)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['registrationNumber'],
          message: 'Enter a valid 14-digit FSSAI Licence / Registration number.',
        });
      }
    }
  });

type RegisterValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const [params] = useSearchParams();
  const initialRole = (['donor', 'ngo', 'volunteer'].includes(params.get('role') || '')
    ? params.get('role')
    : 'donor') as 'donor' | 'ngo' | 'volunteer';

  const { register: registerUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');
  const [certificateUrl, setCertificateUrl] = useState('');
  const [certificateError, setCertificateError] = useState('');
  const [uploadingCert, setUploadingCert] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role: initialRole,
      city: 'Bengaluru',
      organisationType: initialRole === 'ngo' ? 'ngo' : 'restaurant',
    },
  });

  const role = watch('role');

  const docMeta =
    role === 'donor'
      ? {
          idLabel: 'FSSAI Licence / Registration Number *',
          idPlaceholder: '11223344556677',
          idHint: 'Exactly 14 digits required for food business operators.',
          certLabel: 'FSSAI Certificate Image *',
          certHint: 'Upload a clear photo of your FSSAI licence/registration certificate (stored securely in Cloudinary).',
        }
      : role === 'ngo'
        ? {
            idLabel: 'NGO Registration / 80G / Darpan ID *',
            idPlaceholder: 'e.g. KA/2024/0123456 or Trust Reg No.',
            idHint: 'Provide your Trust Deed, Society Registration, 80G, or NGO Darpan ID.',
            certLabel: 'NGO Registration / 80G Certificate *',
            certHint: 'Upload a clear photo of your NGO registration, Trust Deed, or 80G certificate.',
          }
        : {
            idLabel: 'Government ID / Driving Licence Number *',
            idPlaceholder: 'e.g. KA01 20220012345',
            idHint: 'Required for safe pickup coordination and admin verification.',
            certLabel: 'ID / Driving Licence Image *',
            certHint: 'Upload a clear photo of your verified Government ID or Driving Licence (visible only to Admins).',
          };

  const handleCertificatePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCertificateError('');
    setUploadingCert(true);
    try {
      const compressed = await compressImageFile(file, 1280, 0.82);
      const res = await api.post<{ url: string; provider: string }>('/uploads/certificate', {
        dataUrl: compressed,
      });
      setCertificateUrl(res.data.url);
      showToast(
        res.data.provider === 'cloudinary'
          ? 'Certificate uploaded securely to Cloudinary!'
          : 'Certificate attached for verification.',
        'success'
      );
    } catch (err: any) {
      setCertificateUrl('');
      setCertificateError(err?.message || 'Failed to upload certificate image. Please try again.');
    } finally {
      setUploadingCert(false);
    }
  };

  const onSubmit = async (values: RegisterValues) => {
    setServerError('');
    setCertificateError('');

    if (!certificateUrl) {
      setCertificateError(`Please upload your ${docMeta.certLabel.replace(' *', '')} before creating your account.`);
      return;
    }

    try {
      const user = await registerUser({
        ...values,
        verificationDocumentUrl: certificateUrl,
      });
      showToast(
        user.verificationStatus === 'pending'
          ? 'Account created! Awaiting admin verification.'
          : 'Welcome to FoodLoop!',
        'success'
      );
      navigate(getDashboardPath(user.role), { replace: true });
    } catch (err: any) {
      setServerError(err?.message || 'Registration failed. Please check your details.');
    }
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-10 lg:py-14">
        <div className="rounded-3xl border border-cream-200 bg-white p-7 sm:p-10 shadow-sm">
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-forest-950">
            Create your FoodLoop account
          </h1>
          <p className="mt-1.5 text-sm text-stone-600">
            Choose your role below. Verified authority ID and certificate upload are mandatory for every account.
          </p>

          {/* Role Picker */}
          <div className="mt-6 grid grid-cols-3 gap-2.5">
            {[
              { id: 'donor' as const, label: 'Donor', icon: Building2 },
              { id: 'ngo' as const, label: 'NGO / Shelter', icon: Users },
              { id: 'volunteer' as const, label: 'Volunteer', icon: Truck },
            ].map((item) => {
              const Icon = item.icon;
              const active = role === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setValue('role', item.id);
                    setValue('registrationNumber', '');
                    setCertificateUrl('');
                    setCertificateError('');
                    if (item.id === 'ngo') setValue('organisationType', 'ngo');
                    if (item.id === 'donor') setValue('organisationType', 'restaurant');
                  }}
                  className={`flex flex-col items-center gap-1.5 rounded-2xl border p-3.5 text-xs font-bold transition ${
                    active
                      ? 'border-forest-900 bg-forest-900 text-white shadow-sm'
                      : 'border-cream-200 bg-cream-50 text-stone-700 hover:border-forest-700'
                  }`}
                >
                  <Icon className={`w-5 h-5 ${active ? 'text-lime-300' : 'text-forest-800'}`} />
                  {item.label}
                </button>
              );
            })}
          </div>

          {(role === 'ngo' || role === 'volunteer') && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <Info className="w-4 h-4 mt-0.5 shrink-0" />
              <span>
                New <strong>{role === 'ngo' ? 'NGO' : 'Volunteer'}</strong> accounts start as{' '}
                <strong>Pending Review</strong> and require administrator approval of the uploaded certificate before requesting food or accepting pickups.
              </span>
            </div>
          )}

          {serverError && (
            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-5" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-forest-900 mb-1">Full Name *</label>
                <input
                  type="text"
                  {...register('name')}
                  placeholder="Your full name"
                  className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
                />
                {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>}
              </div>
              <div>
                <label className="block text-xs font-semibold text-forest-900 mb-1">Private Phone (10 digits) *</label>
                <div className="flex rounded-xl border border-cream-200 bg-cream-50/50 focus-within:border-forest-800 focus-within:bg-white overflow-hidden">
                  <span className="inline-flex items-center px-3 text-xs font-semibold text-stone-500 bg-cream-100 border-r border-cream-200 select-none">
                    +91
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    {...register('phone', {
                      onChange: (e) => {
                        e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10);
                      },
                    })}
                    placeholder="9876543210"
                    className="w-full bg-transparent px-3.5 py-2.5 text-sm focus:outline-none"
                  />
                </div>
                {errors.phone && <p className="mt-1 text-xs text-rose-600">{errors.phone.message}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-forest-900 mb-1">Email Address *</label>
                <input
                  type="email"
                  {...register('email')}
                  placeholder="you@example.org"
                  className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
                />
                {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
              </div>
              <div>
                <label className="block text-xs font-semibold text-forest-900 mb-1">Password (min 8 chars) *</label>
                <input
                  type="password"
                  {...register('password')}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
                />
                {errors.password && <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>}
              </div>
            </div>

            {(role === 'donor' || role === 'ngo') && (
              <div className="pt-3 border-t border-cream-100 space-y-4">
                <p className="text-xs font-bold uppercase tracking-wider text-stone-500">Organisation Details</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-forest-900 mb-1">Organisation Name</label>
                    <input
                      type="text"
                      {...register('organisationName')}
                      placeholder={role === 'ngo' ? 'e.g. Asha Trust' : 'e.g. Green Leaf Bistro'}
                      className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-forest-900 mb-1">Organisation Type</label>
                    <select
                      {...register('organisationType')}
                      className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
                    >
                      {role === 'donor' ? (
                        <>
                          <option value="restaurant">Restaurant</option>
                          <option value="hotel">Hotel</option>
                          <option value="canteen">College / Office Canteen</option>
                          <option value="event_organiser">Event Organiser</option>
                          <option value="other">Other</option>
                        </>
                      ) : (
                        <>
                          <option value="ngo">NGO / Charitable Trust</option>
                          <option value="community_kitchen">Community Kitchen</option>
                          <option value="shelter">Night Shelter / Home</option>
                          <option value="other">Other</option>
                        </>
                      )}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-forest-900 mb-1">Area / Neighbourhood</label>
                    <input
                      type="text"
                      {...register('area')}
                      placeholder="e.g. Indiranagar, Yelahanka"
                      className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-forest-900 mb-1">Address</label>
                    <input
                      type="text"
                      {...register('address')}
                      placeholder="Street address (kept private until authorised)"
                      className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {role === 'volunteer' && (
              <div className="pt-3 border-t border-cream-100 space-y-4">
                <p className="text-xs font-bold uppercase tracking-wider text-stone-500">Volunteer Pickup Details</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-forest-900 mb-1">Preferred Service Area</label>
                    <input
                      type="text"
                      {...register('serviceArea')}
                      placeholder="e.g. Yelahanka & Hebbal"
                      className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-forest-900 mb-1">Transport / Vehicle</label>
                    <input
                      type="text"
                      {...register('vehicleInfo')}
                      placeholder="e.g. Two-wheeler with insulated bag"
                      className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-forest-900 mb-1">Availability Window</label>
                  <input
                    type="text"
                    {...register('availabilityNote')}
                    placeholder="e.g. Weekdays 6 PM – 10 PM"
                    className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* Mandatory Verified Authority Number + Certificate Upload (Side by Side) */}
            <div className="rounded-2xl border border-forest-100 bg-forest-50/60 p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-forest-900">
                <ShieldCheck className="w-4 h-4 text-forest-800" />
                Authority Verification (Mandatory)
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                <div>
                  <label className="block text-xs font-semibold text-forest-900 mb-1">
                    {docMeta.idLabel}
                  </label>
                  <input
                    type="text"
                    inputMode={role === 'donor' ? 'numeric' : 'text'}
                    maxLength={role === 'donor' ? 14 : 80}
                    {...register('registrationNumber', {
                      onChange: (e) => {
                        if (role === 'donor') {
                          e.target.value = e.target.value.replace(/\D/g, '').slice(0, 14);
                        }
                      },
                    })}
                    placeholder={docMeta.idPlaceholder}
                    className="w-full rounded-xl border border-cream-200 bg-white px-3.5 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-stone-500">{docMeta.idHint}</p>
                  {errors.registrationNumber && (
                    <p className="mt-1 text-xs font-medium text-rose-600">{errors.registrationNumber.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-forest-900 mb-1">
                    {docMeta.certLabel}
                  </label>
                  {certificateUrl ? (
                    <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-white p-2.5">
                      <img
                        src={certificateUrl}
                        alt="Uploaded verification certificate preview"
                        className="h-12 w-16 rounded-lg object-cover border border-cream-200 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-emerald-800 truncate">Certificate uploaded</p>
                        <p className="text-[11px] text-stone-500 truncate">Visible only to Admins</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setCertificateUrl('');
                          setCertificateError('');
                        }}
                        aria-label="Remove uploaded certificate"
                        className="rounded-lg p-1.5 text-stone-500 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <label
                      className={`flex items-center justify-center gap-2 rounded-xl border border-dashed border-forest-700/40 bg-white px-3.5 py-2.5 text-xs font-semibold text-forest-900 cursor-pointer hover:bg-forest-50 transition ${
                        uploadingCert ? 'opacity-60 pointer-events-none' : ''
                      }`}
                    >
                      <Upload className="w-4 h-4 shrink-0" />
                      <span>{uploadingCert ? 'Uploading to Cloudinary...' : 'Upload Certificate Image'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleCertificatePick}
                        disabled={uploadingCert}
                        className="hidden"
                      />
                    </label>
                  )}
                  <p className="mt-1 text-[11px] text-stone-500">{docMeta.certHint}</p>
                  {certificateError && (
                    <p className="mt-1 text-xs font-medium text-rose-600">{certificateError}</p>
                  )}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || uploadingCert}
              className="w-full rounded-xl bg-forest-900 py-3 text-sm font-bold text-white hover:bg-forest-800 disabled:opacity-60 transition mt-2"
            >
              {uploadingCert
                ? 'Uploading certificate...'
                : isSubmitting
                  ? 'Creating account...'
                  : 'Create Account'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-stone-600">
            Already registered?{' '}
            <Link to="/login" className="font-bold text-forest-900 hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </PublicLayout>
  );
}
