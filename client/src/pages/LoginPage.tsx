import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, AlertCircle, Sparkles } from 'lucide-react';
import { PublicLayout, getDashboardPath } from '../layouts/PublicLayout';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { DemoBadge } from '../components/ui/StatusBadge';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginValues = z.infer<typeof loginSchema>;

const DEMO_QUICK_LOGINS = [
  { role: 'Donor', label: 'Banyan Spice Kitchen', email: 'donor@foodloop.demo' },
  { role: 'NGO (Verified)', label: 'Asha Annadaan Trust', email: 'ngo@foodloop.demo' },
  { role: 'Volunteer', label: 'Karthik Gowda', email: 'volunteer@foodloop.demo' },
  { role: 'Admin', label: 'Platform Admin', email: 'admin@foodloop.demo' },
];

export function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPw, setShowPw] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginValues) => {
    setServerError('');
    try {
      const user = await login(values.email, values.password);
      showToast(`Welcome back, ${user.name}!`, 'success');
      const from = (location.state as any)?.from?.pathname;
      navigate(from || getDashboardPath(user.role), { replace: true });
    } catch (err: any) {
      setServerError(err?.message || 'Unable to sign in. Please check your credentials.');
    }
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 rounded-3xl border border-cream-200 bg-white p-7 sm:p-10 shadow-sm">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-forest-950">
              Sign in to FoodLoop
            </h1>
            <p className="mt-1.5 text-sm text-stone-600">
              Access your Donor, NGO, Volunteer, or Administrator dashboard.
            </p>

            {serverError && (
              <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{serverError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-5" noValidate>
              <div>
                <label htmlFor="login-email" className="block text-sm font-semibold text-forest-900 mb-1.5">
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@organisation.org"
                  {...register('email')}
                  className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-4 py-3 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
                />
                {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
              </div>

              <div>
                <label htmlFor="login-password" className="block text-sm font-semibold text-forest-900 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPw ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    {...register('password')}
                    className="w-full rounded-xl border border-cream-200 bg-cream-50/50 px-4 py-3 pr-11 text-sm focus:border-forest-800 focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((s) => !s)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-500 hover:text-forest-900"
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.password && <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-xl bg-forest-900 py-3 text-sm font-bold text-white hover:bg-forest-800 disabled:opacity-60 transition"
              >
                {isSubmitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-stone-600">
              Don’t have an account yet?{' '}
              <Link to="/register" className="font-bold text-forest-900 hover:underline">
                Create an account
              </Link>
            </p>
          </div>

          <aside className="lg:col-span-5 rounded-3xl border border-cream-200 bg-forest-50/70 p-6 sm:p-7 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-forest-900 font-display font-bold text-base">
                <Sparkles className="w-4 h-4 text-forest-800" />
                Demo Accounts
              </div>
              <DemoBadge label="Synthetic" />
            </div>
            <p className="text-xs text-stone-600 leading-relaxed">
              Click any seeded prototype account below to fill credentials for review. Password for all demo accounts is{' '}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-forest-900 border border-cream-200">
                Password@123
              </code>
              .
            </p>
            <div className="space-y-2">
              {DEMO_QUICK_LOGINS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setValue('email', acc.email, { shouldValidate: true });
                    setValue('password', 'Password@123', { shouldValidate: true });
                    setServerError('');
                  }}
                  className="w-full text-left rounded-xl border border-cream-200 bg-white px-4 py-3 hover:border-forest-800 hover:shadow-sm transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-forest-900">{acc.role}</span>
                    <span className="text-[11px] font-medium text-forest-700">Fill credentials →</span>
                  </div>
                  <p className="text-xs text-stone-600 mt-0.5">{acc.label}</p>
                  <p className="text-[11px] font-mono text-stone-400 mt-0.5">{acc.email}</p>
                </button>
              ))}
            </div>
            <p className="text-[11px] text-stone-500">
              Pending NGO test account: <code>pending.ngo@foodloop.demo</code> (blocked from requesting until approved by Admin).
            </p>
          </aside>
        </div>
      </div>
    </PublicLayout>
  );
}
