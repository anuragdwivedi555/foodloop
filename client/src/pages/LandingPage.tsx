import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Building2,
  ChevronDown,
  HandHeart,
  MapPin,
  PackageCheck,
  QrCode,
  ShieldCheck,
  Sparkles,
  Truck,
  Users,
  Utensils,
} from 'lucide-react';
import { PublicLayout } from '../layouts/PublicLayout';
import { api } from '../services/api';
import { PublicStats } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { DemoBadge } from '../components/ui/StatusBadge';

const FAQS = [
  {
    q: 'Who can donate surplus food on FoodLoop?',
    a: 'Restaurants, hotels, college canteens, catering teams, and event organisers can register as Donors and publish safe, edible surplus food with clear preparation times and collection deadlines.',
  },
  {
    q: 'How are NGOs and volunteers verified?',
    a: 'Every newly registered NGO and Volunteer enters a pending review state. Only administrator-approved NGOs can request donations, and only approved volunteers can be assigned pickups. In this prototype, admins review applications manually.',
  },
  {
    q: 'How does the QR handover verification work?',
    a: 'Once a request is accepted, an authorised participant generates a random, single-use, time-limited QR pass (plus an 8-character manual fallback code). No personal data is stored inside the QR. The volunteer scans or enters the code on the server to confirm handover.',
  },
  {
    q: 'What if a listing has no GPS coordinates or I deny location access?',
    a: 'Browser geolocation is completely optional and requested only when you click "Near Me". Listings without coordinates remain fully accessible in List View with clear manual address text.',
  },
  {
    q: 'Are the impact numbers real or simulated?',
    a: 'Every counter on this page is queried live from MongoDB. When synthetic demo data is present for evaluation, it is clearly tagged as Demo Data so it is never misrepresented as real-world impact.',
  },
];

export function LandingPage() {
  const { t } = useLanguage();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const { data: stats } = useQuery({
    queryKey: ['public-stats'],
    queryFn: async () => {
      const res = await api.get<PublicStats>('/public/stats');
      return res.data;
    },
    staleTime: 30000,
  });

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-cream-200/80">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-6 animate-fade-in">
              <div className="inline-flex items-center gap-2 rounded-full border border-lime-300 bg-lime-100/80 px-3.5 py-1.5 text-xs font-bold text-forest-900">
                <Sparkles className="w-3.5 h-3.5 text-forest-800" />
                {t('hero_badge')}
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-extrabold tracking-tight text-forest-950 leading-[1.08]">
                {t('hero_title')}
              </h1>

              <p className="text-base sm:text-lg text-stone-600 leading-relaxed max-w-xl">
                {t('hero_subtitle')}
              </p>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <Link
                  to="/register?role=donor"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-forest-900 px-6 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-forest-800 transition"
                >
                  {t('hero_cta_donate')}
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/explore"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-forest-900/20 bg-white px-6 py-3.5 text-sm font-bold text-forest-900 hover:bg-forest-50 transition"
                >
                  <MapPin className="w-4 h-4 text-forest-800" />
                  {t('hero_cta_find')}
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs font-medium text-stone-500">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-forest-800" />
                  Verified NGO network
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <QrCode className="w-4 h-4 text-forest-800" />
                  Single-use QR handover
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <PackageCheck className="w-4 h-4 text-forest-800" />
                  English • ಕನ್ನಡ • हिन्दी
                </span>
              </div>
            </div>

            <div className="lg:col-span-6 relative">
              <div className="relative rounded-3xl overflow-hidden border border-cream-200 bg-white shadow-[0_20px_50px_rgba(20,58,42,0.12)]">
                <img
                  src="/images/hero-food.jpg"
                  alt="Freshly prepared vegetarian surplus meals and sourdough loaves packed cleanly in eco-friendly containers"
                  className="w-full h-[360px] sm:h-[440px] object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-forest-950/75 via-forest-950/25 to-transparent p-6">
                  <div className="flex flex-wrap items-end justify-between gap-4 text-white">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-lime-300">
                        {t('tagline')}
                      </p>
                      <p className="font-display text-lg font-bold">
                        Safe, traceable redistribution in hours — not landfills.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Subtle floating live status card */}
              <div className="hidden sm:flex items-center gap-3 rounded-2xl border border-cream-200 bg-white px-4 py-3 shadow-lg absolute -bottom-5 -left-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-lime-200 text-forest-950">
                  <Utensils className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-display text-xl font-extrabold text-forest-900 leading-none">
                    {stats?.activeDonations ?? '—'}
                  </p>
                  <p className="text-[11px] font-semibold text-stone-500 mt-0.5">
                    {t('stat_active')} right now
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Impact Stats Band (DB-backed) */}
      <section id="impact" className="py-14 bg-white border-b border-cream-200/80">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-forest-950">
                {t('impact_title')}
              </h2>
              <p className="mt-1 text-sm text-stone-600">{t('impact_subtitle')}</p>
            </div>
            {stats?.containsDemoData && (
              <div className="inline-flex items-center gap-2">
                <DemoBadge label="Includes Synthetic Demo Data" />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {[
              { label: t('stat_active'), value: stats?.activeDonations ?? 0 },
              { label: t('stat_handovers'), value: stats?.completedHandovers ?? 0 },
              { label: t('stat_units'), value: stats?.totalUnitsRedistributed ?? 0 },
              { label: t('stat_ngos'), value: stats?.approvedNgos ?? 0 },
              { label: t('stat_volunteers'), value: stats?.approvedVolunteers ?? 0 },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-cream-200 bg-cream-50/70 px-5 py-5 text-center"
              >
                <p className="font-display text-3xl sm:text-4xl font-extrabold text-forest-900">
                  {item.value}
                </p>
                <p className="mt-1 text-xs font-semibold text-stone-600">{item.label}</p>
              </div>
            ))}
          </div>

          {stats?.containsDemoData && (
            <p className="mt-4 text-xs text-stone-500">{t('hero_demo_note')}</p>
          )}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-bold uppercase tracking-widest text-forest-700 mb-2">
              Structured Workflow
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-forest-950">
              {t('how_title')}
            </h2>
            <p className="mt-3 text-stone-600">{t('how_subtitle')}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                num: '01',
                title: t('step1_title'),
                desc: t('step1_desc'),
                icon: Utensils,
              },
              {
                num: '02',
                title: t('step2_title'),
                desc: t('step2_desc'),
                icon: HandHeart,
              },
              {
                num: '03',
                title: t('step3_title'),
                desc: t('step3_desc'),
                icon: QrCode,
              },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="rounded-3xl border border-cream-200 bg-white p-7 shadow-[0_2px_16px_rgba(20,58,42,0.03)] hover:shadow-[0_12px_30px_rgba(20,58,42,0.07)] transition"
                >
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-forest-900 text-lime-300">
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="font-display text-3xl font-extrabold text-cream-200">
                      {step.num}
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-forest-950">{step.title}</h3>
                  <p className="mt-2 text-sm text-stone-600 leading-relaxed">{step.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Roles / User Categories */}
      <section className="py-20 bg-forest-950 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-xs font-bold uppercase tracking-widest text-lime-300">
                Coordinated Ecosystem
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold leading-tight">
                {t('roles_title')}
              </h2>
              <p className="text-stone-300 text-sm sm:text-base leading-relaxed">
                Each role gets a focused dashboard with strict server-side permissions, status timelines, allergen visibility, and privacy-safe pickup details.
              </p>
              <div className="rounded-2xl overflow-hidden border border-white/10 mt-4">
                <img
                  src="/images/donor-kitchen.jpg"
                  alt="Clean commercial kitchen counter with fresh catering trays ready for food redistribution"
                  className="w-full h-56 object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-7 space-y-4">
              {[
                {
                  icon: Building2,
                  title: t('role_donor'),
                  subtitle: 'Restaurants, hotels, college canteens & event organisers',
                  desc: 'List surplus meals in under 60 seconds, review incoming NGO requests, prevent over-allocation automatically, and track every handover to completion.',
                  to: '/register?role=donor',
                  cta: 'Register as Donor',
                },
                {
                  icon: Users,
                  title: t('role_ngo'),
                  subtitle: 'Verified NGOs, community kitchens & local shelters',
                  desc: 'Discover active food on list or interactive map views, filter by category, quantity, dietary tags and deadline, request needed portions, and confirm receipt.',
                  to: '/register?role=ngo',
                  cta: 'Register NGO',
                },
                {
                  icon: Truck,
                  title: t('role_volunteer'),
                  subtitle: 'Trusted local pickup & delivery coordinators',
                  desc: 'View only assigned pickups with donor instructions and route links, mark food collected, and close the loop with secure QR or manual code verification.',
                  to: '/register?role=volunteer',
                  cta: 'Join as Volunteer',
                },
              ].map((role) => {
                const Icon = role.icon;
                return (
                  <div
                    key={role.title}
                    className="rounded-2xl border border-white/10 bg-white/5 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5 hover:bg-white/10 transition"
                  >
                    <div className="flex items-start gap-4">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-lime-400 text-forest-950 shrink-0">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-display text-lg font-bold text-white">{role.title}</h3>
                        <p className="text-xs font-medium text-lime-300 mt-0.5">{role.subtitle}</p>
                        <p className="text-sm text-stone-300 mt-2 leading-relaxed">{role.desc}</p>
                      </div>
                    </div>
                    <Link
                      to={role.to}
                      className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-forest-950 hover:bg-lime-300 transition"
                    >
                      {role.cta}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Social Impact Story */}
      <section className="py-20 bg-white border-b border-cream-200/80">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6">
              <div className="rounded-3xl overflow-hidden border border-cream-200 shadow-lg">
                <img
                  src="/images/impact-community.jpg"
                  alt="Volunteers handing neatly packed fresh meals to a local community coordinator"
                  className="w-full h-[340px] sm:h-[400px] object-cover"
                />
              </div>
            </div>
            <div className="lg:col-span-6 space-y-5">
              <p className="text-xs font-bold uppercase tracking-widest text-forest-700">
                Trust, Safety &amp; Dignity
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-forest-950 leading-tight">
                Designed around real-world safety and accountability.
              </h2>
              <p className="text-stone-600 text-sm sm:text-base leading-relaxed">
                Good intentions aren’t enough when food is time-sensitive. FoodLoop embeds clear food-safety declarations, allergen tags, strict expiry locks, atomic quantity reservation, and immutable audit trails into every single handover.
              </p>
              <ul className="space-y-3 text-sm text-stone-700">
                {[
                  'Private contact details & exact pickup gates remain hidden until a request is accepted.',
                  'Single-use SHA-256 hashed QR tokens prevent fake or duplicate handover claims.',
                  'Built-in English, Kannada, and Hindi dictionaries with optional Web Speech voice assistance.',
                  'Food-safety responsibilities and collection deadlines remain visible on every screen.',
                ].map((point) => (
                  <li key={point} className="flex items-start gap-2.5">
                    <span className="mt-1 h-2 w-2 rounded-full bg-lime-500 shrink-0" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
              <div className="pt-2">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-xl bg-forest-900 px-5 py-3 text-sm font-bold text-white hover:bg-forest-800 transition"
                >
                  Try the Live Prototype
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <h2 className="font-display text-3xl font-extrabold text-forest-950">
              Frequently Asked Questions
            </h2>
            <p className="mt-2 text-sm text-stone-600">
              Everything you need to know about using the FoodLoop platform.
            </p>
          </div>
          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-2xl border border-cream-200 bg-white overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left font-display text-sm sm:text-base font-bold text-forest-950 hover:bg-cream-50/70 transition"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`w-5 h-5 text-forest-700 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-5 text-sm text-stone-600 leading-relaxed border-t border-cream-100 pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
