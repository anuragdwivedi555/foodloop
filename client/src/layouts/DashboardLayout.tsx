import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LogOut,
  Menu,
  X,
  UserCircle2,
  Compass,
  Package,
  Truck,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { LanguageSwitcher } from '../components/ui/LanguageSwitcher';
import { NotificationBell } from '../components/ui/NotificationBell';
import { VerificationBadge, DemoBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';

interface DashboardLayoutProps {
  title: string;
  subtitle?: string;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

export function DashboardLayout({ title, subtitle, headerAction, children }: DashboardLayoutProps) {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const navItems = [
    ...(user?.role === 'donor' ? [{ to: '/donor', label: 'Donor Workspace', icon: Package }] : []),
    ...(user?.role === 'ngo' ? [{ to: '/ngo', label: 'NGO Workspace', icon: Compass }] : []),
    ...(user?.role === 'volunteer' ? [{ to: '/volunteer', label: 'My Pickups', icon: Truck }] : []),
    ...(user?.role === 'admin' ? [{ to: '/admin', label: 'Admin Panel', icon: ShieldCheck }] : []),
    { to: '/explore', label: 'Live Food Map', icon: Compass },
    { to: '/profile', label: 'Profile & Settings', icon: UserCircle2 },
  ];

  const roleLabel =
    user?.role === 'ngo'
      ? 'NGO'
      : user?.role === 'donor'
        ? 'Donor'
        : user?.role === 'volunteer'
          ? 'Volunteer'
          : 'Admin';

  return (
    <div className="min-h-screen bg-cream-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r border-cream-200 bg-white fixed inset-y-0 left-0 z-40">
        <div className="flex h-16 items-center px-6 border-b border-cream-200">
          <Logo to="/" size="md" />
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Dashboard navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-forest-900 text-white shadow-sm'
                      : 'text-stone-600 hover:bg-forest-50 hover:text-forest-900'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-cream-200 p-4 space-y-3">
          <div className="rounded-xl bg-cream-50 border border-cream-200 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-forest-800">{roleLabel}</span>
              {user?.isDemo && <DemoBadge label="Demo" />}
            </div>
            <p className="mt-1 text-sm font-semibold text-forest-900 truncate">{user?.name}</p>
            <p className="text-xs text-stone-500 truncate">{user?.organisation?.organisationName || user?.email}</p>
            {(user?.role === 'ngo' || user?.role === 'volunteer') && (
              <div className="mt-2">
                <VerificationBadge status={user.verificationStatus} />
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-cream-200 px-3 py-2 text-sm font-semibold text-stone-700 hover:bg-cream-100 hover:text-forest-900 transition"
          >
            <LogOut className="w-4 h-4" />
            {t('nav_logout')}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-forest-950/40 backdrop-blur-[2px]"
          onClick={() => setSidebarOpen(false)}
        >
          <aside
            className="w-64 h-full bg-white flex flex-col shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-16 items-center justify-between px-5 border-b border-cream-200">
              <Logo to="/" size="sm" />
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close sidebar"
                className="p-1.5 rounded-lg text-stone-600 hover:bg-cream-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                        isActive ? 'bg-forest-900 text-white' : 'text-stone-700 hover:bg-forest-50'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>
            <div className="border-t border-cream-200 p-4">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-cream-200 px-3 py-2 text-sm font-semibold text-stone-700"
              >
                <LogOut className="w-4 h-4" />
                {t('nav_logout')}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-cream-50/90 backdrop-blur-md border-b border-cream-200 flex items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="lg:hidden rounded-lg border border-cream-200 bg-white p-2 text-forest-900"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="truncate">
              <h1 className="font-display text-lg sm:text-xl font-bold text-forest-900 truncate">{title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <LanguageSwitcher compact />
            <NotificationBell />
            <Link
              to="/profile"
              className="hidden sm:inline-flex items-center gap-2 rounded-lg border border-cream-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-forest-900 hover:bg-cream-100 transition"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-forest-900 text-lime-300 text-[11px] font-bold">
                {(user?.name || 'U').slice(0, 1).toUpperCase()}
              </span>
              <span className="max-w-[110px] truncate">{user?.name}</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto space-y-6">
          {(subtitle || headerAction) && (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              {subtitle && <p className="text-sm text-stone-600">{subtitle}</p>}
              {headerAction && <div className="shrink-0">{headerAction}</div>}
            </div>
          )}

          {(user?.role === 'ngo' || user?.role === 'volunteer') && user.verificationStatus !== 'approved' && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-sm text-amber-900">
                <p className="font-bold">
                  {user.verificationStatus === 'rejected'
                    ? 'Verification Declined'
                    : t('pending_verification_title')}
                </p>
                <p className="mt-0.5 text-amber-800/90">
                  {user.verificationStatus === 'rejected'
                    ? user.rejectionReason || 'Contact the platform administrator for details.'
                    : t('pending_verification_desc')}
                </p>
              </div>
            </div>
          )}

          {children}

          <div className="pt-4 border-t border-cream-200/70">
            <p className="text-[11px] text-stone-500 leading-relaxed">{t('food_safety_notice')}</p>
          </div>
        </main>
      </div>
    </div>
  );
}
