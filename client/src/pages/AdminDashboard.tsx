import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  Users,
  Package,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  XCircle,
  Ban,
  Flag,
  History,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { StatCard, EmptyState } from '../components/ui/EmptyState';
import { StatusBadge, VerificationBadge, DemoBadge } from '../components/ui/StatusBadge';
import { api } from '../services/api';
import { Donation } from '../types';
import { CATEGORY_LABELS, formatDateTime } from '../utils/format';
import { useToast } from '../contexts/ToastContext';
import { useLanguage } from '../contexts/LanguageContext';

const PIE_COLORS = ['#143A2A', '#84CC16', '#0EA5E9', '#F59E0B', '#6366F1', '#16A34A', '#94A3B8'];

export function AdminDashboard() {
  const { showToast } = useToast();
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'overview' | 'verifications' | 'users' | 'donations' | 'audit'>('overview');

  const { data: metrics } = useQuery({
    queryKey: ['admin-metrics'],
    queryFn: async () => (await api.get('/admin/metrics')).data,
  });

  const { data: verifications = [] } = useQuery({
    queryKey: ['admin-verifications'],
    queryFn: async () => (await api.get<any[]>('/admin/verifications?status=all')).data,
  });

  const { data: users = [] } = useQuery({
    queryKey: ['admin-users'],
    queryFn: async () => (await api.get<any[]>('/admin/users')).data,
  });

  const { data: donations = [] } = useQuery({
    queryKey: ['admin-donations'],
    queryFn: async () => (await api.get<Donation[]>('/donations?status=all&limit=50')).data,
  });

  const { data: auditLogs = [] } = useQuery({
    queryKey: ['admin-audit'],
    queryFn: async () => (await api.get<any[]>('/admin/audit-logs?limit=80')).data,
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-metrics'] });
    queryClient.invalidateQueries({ queryKey: ['admin-verifications'] });
    queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    queryClient.invalidateQueries({ queryKey: ['admin-donations'] });
    queryClient.invalidateQueries({ queryKey: ['admin-audit'] });
    queryClient.invalidateQueries({ queryKey: ['public-stats'] });
  };

  const verifyMutation = useMutation({
    mutationFn: ({ id, decision, reason }: { id: string; decision: 'approve' | 'reject'; reason?: string }) =>
      api.patch(`/admin/verifications/${id}`, { decision, reason }),
    onSuccess: (res) => {
      showToast(res.message || 'Verification updated.', 'success');
      refresh();
    },
    onError: (err: any) => showToast(err?.message || 'Action failed.', 'error'),
  });

  const userStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'active' | 'suspended' }) =>
      api.patch(`/admin/users/${id}/status`, { status }),
    onSuccess: (res) => {
      showToast(res.message || 'User status updated.', 'success');
      refresh();
    },
    onError: (err: any) => showToast(err?.message || 'Failed to update status.', 'error'),
  });

  const moderateMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'flag' | 'unflag' | 'remove' }) =>
      api.patch(`/admin/donations/${id}/moderate`, { action }),
    onSuccess: (res) => {
      showToast(res.message || 'Moderation applied.', 'info');
      refresh();
    },
    onError: (err: any) => showToast(err?.message || 'Moderation failed.', 'error'),
  });

  const s = metrics?.summary;
  const pendingCount = (s?.pendingNgoVerifications ?? 0) + (s?.pendingVolunteerVerifications ?? 0);

  return (
    <DashboardLayout
      title={t('admin_title')}
      subtitle="Verify NGOs and volunteers, monitor donations, moderate flagged listings, and inspect immutable audit logs."
      headerAction={s?.containsDemoData ? <DemoBadge label="Contains Synthetic Demo Data" /> : undefined}
    >
      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Users"
          value={s?.totalUsers ?? 0}
          sublabel={`${s?.totalDonors ?? 0} donors • ${s?.totalNgos ?? 0} NGOs • ${s?.totalVolunteers ?? 0} vol`}
          icon={Users}
          accent="forest"
        />
        <StatCard
          label="Pending Verifications"
          value={pendingCount}
          sublabel={`${s?.pendingNgoVerifications ?? 0} NGOs • ${s?.pendingVolunteerVerifications ?? 0} volunteers`}
          icon={ShieldAlert}
          accent="amber"
        />
        <StatCard
          label="Active Donations"
          value={s?.activeDonations ?? 0}
          sublabel={`${s?.expiredDonations ?? 0} expired`}
          icon={Package}
          accent="lime"
        />
        <StatCard
          label="Completed Handovers"
          value={s?.completedHandovers ?? 0}
          sublabel={`${s?.totalUnitsHandedOver ?? 0} units redistributed`}
          icon={CheckCircle2}
          accent="sky"
        />
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-cream-200 pb-2">
        {[
          { id: 'overview' as const, label: 'Analytics' },
          { id: 'verifications' as const, label: `Verifications (${pendingCount} pending)` },
          { id: 'users' as const, label: `Users (${users.length})` },
          { id: 'donations' as const, label: `Donations (${donations.length})` },
          { id: 'audit' as const, label: 'Audit Logs' },
        ].map((tItem) => (
          <button
            key={tItem.id}
            type="button"
            onClick={() => setTab(tItem.id)}
            className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition ${
              tab === tItem.id ? 'bg-forest-900 text-white' : 'text-stone-600 hover:bg-cream-100'
            }`}
          >
            {tItem.label}
          </button>
        ))}
      </div>

      {/* Overview / Charts */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-cream-200 bg-white p-6 shadow-sm">
            <h3 className="font-display text-base font-bold text-forest-950 mb-4">
              7-Day Donation &amp; Handover Activity
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics?.charts?.dailyActivity || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7E4DC" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#5C6660' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#5C6660' }} />
                  <Tooltip />
                  <Bar dataKey="donations" name="Donations" fill="#143A2A" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="handovers" name="Handovers" fill="#84CC16" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-cream-200 bg-white p-6 shadow-sm">
            <h3 className="font-display text-base font-bold text-forest-950 mb-4">
              Surplus Listings by Food Category
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={(metrics?.charts?.byCategory || []).map((c: any) => ({
                      name: CATEGORY_LABELS[c.category as keyof typeof CATEGORY_LABELS] || c.category,
                      value: c.count,
                    }))}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={85}
                    label={({ name, value }) => `${name} (${value})`}
                  >
                    {(metrics?.charts?.byCategory || []).map((_: any, i: number) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Verifications Queue */}
      {tab === 'verifications' && (
        verifications.length === 0 ? (
          <EmptyState icon={ShieldCheck} title="Queue is clear" description="No NGO or volunteer applications to review." />
        ) : (
          <div className="space-y-3">
            {verifications.map((v) => (
              <div key={v.id} className="rounded-2xl border border-cream-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-forest-50 border border-forest-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-forest-900">
                      {v.role}
                    </span>
                    <VerificationBadge status={v.verificationStatus} />
                    {v.isDemo && <DemoBadge />}
                  </div>
                  <h4 className="font-display text-base font-bold text-forest-950">
                    {v.organisation?.organisationName || v.name}
                  </h4>
                  <p className="text-xs text-stone-600">
                    Contact: {v.name} ({v.email}) {v.phone ? `• ${v.phone}` : ''}
                  </p>
                  {v.organisation?.registrationNumber && (
                    <p className="text-xs text-stone-500">Ref ID: <code>{v.organisation.registrationNumber}</code> • {v.organisation.address}</p>
                  )}
                  {v.role === 'volunteer' && (
                    <p className="text-xs text-stone-500">Area: {v.serviceArea || '—'} • Transport: {v.vehicleInfo || '—'}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {v.verificationStatus !== 'approved' && (
                    <button
                      type="button"
                      onClick={() => verifyMutation.mutate({ id: v.id, decision: 'approve' })}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-forest-900 px-4 py-2 text-xs font-bold text-white hover:bg-forest-800 transition"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-lime-300" />
                      Approve
                    </button>
                  )}
                  {v.verificationStatus !== 'rejected' && (
                    <button
                      type="button"
                      onClick={() =>
                        verifyMutation.mutate({
                          id: v.id,
                          decision: 'reject',
                          reason: 'Additional verification details required.',
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 transition"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* Users Table */}
      {tab === 'users' && (
        <div className="rounded-2xl border border-cream-200 bg-white overflow-x-auto shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-cream-200 bg-cream-50 text-stone-500 uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3 font-semibold">User</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Verification</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-100">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-cream-50/50">
                  <td className="px-4 py-3">
                    <p className="font-bold text-forest-950">{u.name} {u.isDemo && <DemoBadge label="Demo" />}</p>
                    <p className="text-stone-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-3 uppercase font-semibold text-forest-800">{u.role}</td>
                  <td className="px-4 py-3"><VerificationBadge status={u.verificationStatus} /></td>
                  <td className="px-4 py-3">
                    <span className={`font-semibold ${u.status === 'active' ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {u.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {u.role !== 'admin' && (
                      <button
                        type="button"
                        onClick={() =>
                          userStatusMutation.mutate({
                            id: u.id,
                            status: u.status === 'active' ? 'suspended' : 'active',
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-cream-200 px-3 py-1.5 font-semibold text-stone-700 hover:bg-cream-100"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        {u.status === 'active' ? 'Suspend' : 'Reinstate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Donation Moderation */}
      {tab === 'donations' && (
        <div className="rounded-2xl border border-cream-200 bg-white overflow-x-auto shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-cream-200 bg-cream-50 text-stone-500 uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3 font-semibold">Listing</th>
                <th className="px-4 py-3 font-semibold">Qty</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Deadline</th>
                <th className="px-4 py-3 font-semibold text-right">Moderation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-100">
              {donations.map((d) => (
                <tr key={d.id} className={d.isFlagged ? 'bg-rose-50/40' : 'hover:bg-cream-50/50'}>
                  <td className="px-4 py-3">
                    <p className="font-bold text-forest-950">{d.title}</p>
                    <p className="text-stone-500">{d.donorName} • {d.area}</p>
                  </td>
                  <td className="px-4 py-3 font-semibold text-forest-900">
                    {d.remainingQuantity}/{d.quantity} {d.unit}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={d.status} />
                  </td>
                  <td className="px-4 py-3 text-stone-600">{formatDateTime(d.collectionDeadline)}</td>
                  <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => moderateMutation.mutate({ id: d.id, action: d.isFlagged ? 'unflag' : 'flag' })}
                      className="inline-flex items-center gap-1 rounded-lg border border-cream-200 px-2.5 py-1 font-semibold text-stone-700 hover:bg-amber-50"
                    >
                      <Flag className="w-3 h-3" />
                      {d.isFlagged ? 'Unflag' : 'Flag'}
                    </button>
                    {d.status !== 'cancelled' && d.status !== 'delivered' && (
                      <button
                        type="button"
                        onClick={() => moderateMutation.mutate({ id: d.id, action: 'remove' })}
                        className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        Remove
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Audit Logs */}
      {tab === 'audit' && (
        <div className="rounded-2xl border border-cream-200 bg-white overflow-x-auto shadow-sm">
          {auditLogs.length === 0 ? (
            <div className="p-8">
              <EmptyState icon={History} title="No audit events" description="Actions will appear here automatically." />
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-cream-200 bg-cream-50 text-stone-500 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 font-semibold">Time</th>
                  <th className="px-4 py-3 font-semibold">Actor</th>
                  <th className="px-4 py-3 font-semibold">Action</th>
                  <th className="px-4 py-3 font-semibold">Entity</th>
                  <th className="px-4 py-3 font-semibold">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-100">
                {auditLogs.map((l) => (
                  <tr key={l.id} className="hover:bg-cream-50/50">
                    <td className="px-4 py-3 whitespace-nowrap text-stone-500">{formatDateTime(l.createdAt)}</td>
                    <td className="px-4 py-3 font-semibold text-forest-900">
                      {l.actorName} <span className="text-stone-400 font-normal">({l.actorRole})</span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] font-bold text-forest-800">{l.action}</td>
                    <td className="px-4 py-3 capitalize text-stone-600">{l.entityType}</td>
                    <td className="px-4 py-3 text-stone-600">{l.note || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
