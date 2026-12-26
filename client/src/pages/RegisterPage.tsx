import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, Building2, Users, Truck, Info } from 'lucide-react';
import { PublicLayout, getDashboardPath } from '../layouts/PublicLayout';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

const registerSchema = z.object({
  role: z.enum(['donor', 'ngo', 'volunteer']),
  name: z.string().min(2, 'Full name is required'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  phone: z.string().optional(),
  organisationName: z.string().optional(),
  organisationType: z
    .enum(['restaurant', 'hotel', 'canteen', 'event_organiser', 'ngo', 'community_kitchen', 'shelter', 'other'])
    .optional(),
  registrationNumber: z.string().optional(),
  address: z.string().optional(),
  area: z.string().optional(),
  city: z.string().optional(),
  vehicleInfo: z.string().optional(),
  serviceArea: z.string().optional(),
  availabilityNote: z.string().optional(),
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

  const onSubmit = async (values: RegisterValues) => {
    setServerError('');
    try {
      const user = await registerUser(values);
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
      <div className="mx-auto max-w-2xl px-4 sm:px-6 py-10 lg:py-14">
        <div className="rounded-3xl border border-cream-200 bg-white p-7 sm:p-10 shadow-sm">
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-forest-950">
            Create your FoodLoop account
          </h1>
          <p className="mt-1.5 text-sm text-stone-600">
            Choose your role below. Admin accounts cannot be created via public registration.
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
                <strong>Pending Review</strong> and require administrator approval before requesting food or receiving pickups.
              </span>
            </div>
          )}

          {serverError && (
            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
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
                <label className="block text-xs font-semibold text-forest-900 mb-1">Private Phone (optional)</label>
                <input
                  type="tel"
                  {...register('phone')}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
                />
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
                    <label className="block text-xs font-semibold text-forest-900 mb-1">Registration / FSSAI / 80G Ref</label>
                    <input
                      type="text"
                      {...register('registrationNumber')}
                      placeholder="Optional reference ID"
                      className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-forest-900 mb-1">Area / Neighbourhood</label>
                    <input
                      type="text"
                      {...register('area')}
                      placeholder="e.g. Indiranagar, Yelahanka"
                      className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
                    />
                  </div>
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

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-xl bg-forest-900 py-3 text-sm font-bold text-white hover:bg-forest-800 disabled:opacity-60 transition mt-2"
            >
              {isSubmitting ? 'Creating account...' : 'Create Account'}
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
