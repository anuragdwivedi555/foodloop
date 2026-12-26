import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut, LayoutDashboard } from 'lucide-react';
import { Logo } from '../components/Logo';
import { LanguageSwitcher } from '../components/ui/LanguageSwitcher';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';

export function getDashboardPath(role?: string): string {
  switch (role) {
    case 'donor':
      return '/donor';
    case 'ngo':
      return '/ngo';
    case 'volunteer':
      return '/volunteer';
    case 'admin':
      return '/admin';
    default:
      return '/login';
  }
}

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen flex flex-col bg-cream-50 text-[#1A1F1C]">
      <header className="sticky top-0 z-50 border-b border-cream-200/80 bg-cream-50/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Logo to="/" />

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-700" aria-label="Main navigation">
            <a href="/#how-it-works" className="hover:text-forest-900 transition">
              {t('nav_how')}
            </a>
            <a href="/#impact" className="hover:text-forest-900 transition">
              {t('nav_impact')}
            </a>
            <NavLink to="/explore" className={({ isActive }) => (isActive ? 'text-forest-900 font-semibold' : 'hover:text-forest-900 transition')}>
              {t('nav_explore')}
            </NavLink>
            <a href="/#faq" className="hover:text-forest-900 transition">
              {t('nav_faq')}
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <LanguageSwitcher compact />
            {user ? (
              <>
                <Link
                  to={getDashboardPath(user.role)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-forest-900 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-800 transition"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  {t('nav_dashboard')}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label={t('nav_logout')}
                  className="rounded-xl border border-cream-200 bg-white p-2 text-stone-600 hover:text-forest-900 transition"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-forest-900 hover:bg-forest-50 transition"
                >
                  {t('nav_login')}
                </Link>
                <Link
                  to="/register"
                  className="rounded-xl bg-forest-900 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-800 shadow-sm transition"
                >
                  {t('nav_register')}
                </Link>
              </>
            )}
          </div>

          <div className="flex md:hidden items-center gap-2">
            <LanguageSwitcher compact />
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="Toggle navigation menu"
              className="rounded-lg border border-cream-200 bg-white p-2 text-forest-900"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="md:hidden border-t border-cream-200 bg-white px-4 py-4 space-y-3 shadow-md animate-fade-in">
            <a href="/#how-it-works" onClick={() => setMenuOpen(false)} className="block py-1.5 text-sm font-medium text-stone-700">
              {t('nav_how')}
            </a>
            <a href="/#impact" onClick={() => setMenuOpen(false)} className="block py-1.5 text-sm font-medium text-stone-700">
              {t('nav_impact')}
            </a>
            <Link to="/explore" onClick={() => setMenuOpen(false)} className="block py-1.5 text-sm font-medium text-stone-700">
              {t('nav_explore')}
            </Link>
            <a href="/#faq" onClick={() => setMenuOpen(false)} className="block py-1.5 text-sm font-medium text-stone-700">
              {t('nav_faq')}
            </a>
            <div className="pt-2 border-t border-cream-100 flex flex-col gap-2">
              {user ? (
                <>
                  <Link
                    to={getDashboardPath(user.role)}
                    onClick={() => setMenuOpen(false)}
                    className="w-full rounded-xl bg-forest-900 px-4 py-2.5 text-center text-sm font-semibold text-white"
                  >
                    {t('nav_dashboard')}
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      handleLogout();
                    }}
                    className="w-full rounded-xl border border-cream-200 px-4 py-2.5 text-sm font-semibold text-stone-700"
                  >
                    {t('nav_logout')}
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMenuOpen(false)}
                    className="w-full rounded-xl border border-cream-200 px-4 py-2.5 text-center text-sm font-semibold text-forest-900"
                  >
                    {t('nav_login')}
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMenuOpen(false)}
                    className="w-full rounded-xl bg-forest-900 px-4 py-2.5 text-center text-sm font-semibold text-white"
                  >
                    {t('nav_register')}
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-forest-900/10 bg-forest-950 text-stone-300">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
            <div className="md:col-span-2 space-y-4">
              <Logo to="/" light />
              <p className="text-sm text-stone-400 max-w-md leading-relaxed">
                {t('tagline')} Smart surplus food redistribution connecting donors, verified NGOs, and community volunteers with transparent QR handover verification.
              </p>
              <p className="text-xs text-stone-500">
                Societal Prototype • Not a food-safety certification or commercial payment marketplace.
              </p>
            </div>
            <div>
              <h4 className="font-display text-sm font-bold text-white mb-3">Platform</h4>
              <ul className="space-y-2 text-sm text-stone-400">
                <li><Link to="/explore" className="hover:text-lime-300 transition">Explore Surplus Food</Link></li>
                <li><Link to="/register?role=donor" className="hover:text-lime-300 transition">Become a Donor</Link></li>
                <li><Link to="/register?role=ngo" className="hover:text-lime-300 transition">Register an NGO</Link></li>
                <li><Link to="/register?role=volunteer" className="hover:text-lime-300 transition">Volunteer With Us</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-display text-sm font-bold text-white mb-3">Contact &amp; Info</h4>
              <ul className="space-y-2 text-sm text-stone-400">
                <li>Bengaluru Local-Area Prototype</li>
                <li>support@foodloop.demo</li>
                <li>Map tiles: &copy; OpenStreetMap contributors</li>
                <li><a href="/#faq" className="hover:text-lime-300 transition">Safety &amp; FAQ</a></li>
              </ul>
            </div>
          </div>
          <div className="mt-10 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-500">
            <span>&copy; {new Date().getFullYear()} FoodLoop. Good Food. Better Futures.</span>
            <span>Built with React, Express, TypeScript &amp; MongoDB Atlas</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
