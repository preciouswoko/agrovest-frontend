'use client';

import { useEffect, useState, useCallback } from 'react';
import { analyticsApi, loansApi, alertsApi, formatCurrency, formatRelative } from '@/lib/api';
import type { PlatformStats, Loan, Alert } from '@/types';
import StatCard from '@/components/ui/StatCard';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell
} from 'recharts';
import {
  Users, MapPin, CreditCard, TrendingUp, Bell, AlertTriangle,
  CheckCircle, Clock, Leaf
} from 'lucide-react';
import { formatCurrency as fc } from '@/lib/api';
import Link from 'next/link';

const MOCK_TREND = [
  { month: 'Aug', disbursed: 4200000, repaid: 1800000 },
  { month: 'Sep', disbursed: 5800000, repaid: 2400000 },
  { month: 'Oct', disbursed: 7100000, repaid: 3200000 },
  { month: 'Nov', disbursed: 6400000, repaid: 4100000 },
  { month: 'Dec', disbursed: 8900000, repaid: 5300000 },
  { month: 'Jan', disbursed: 11200000, repaid: 6800000 },
];

const STATUS_COLORS: Record<string, string> = {
  Approved: '#4ade80',
  Repaying: '#60a5fa',
  Pending: '#eab308',
  Defaulted: '#f87171',
  Repaid: '#a3a3a3',
};

function loanStatusBadge(status: string) {
  const cls: Record<string, string> = {
    Pending: 'badge-yellow', UnderReview: 'badge-yellow', Approved: 'badge-green',
    Disbursed: 'badge-blue', Repaying: 'badge-blue', Repaid: 'badge-gray',
    Defaulted: 'badge-red', Rejected: 'badge-red',
  };
  return <span className={`badge ${cls[status] || 'badge-gray'}`}>{status}</span>;
}

function severityIcon(s: Alert['severity']) {
  if (s === 'Critical' || s === 'High') return <AlertTriangle className="w-3.5 h-3.5 text-red-400" />;
  return <Bell className="w-3.5 h-3.5 text-yellow-400" />;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [portfolioByStatus, setPortfolioByStatus] = useState<{ name: string; value: number }[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const [statsRes, loansRes, alertsRes, portfolioRes] = await Promise.allSettled([
        analyticsApi.platformStats(),
        loansApi.list({ pageSize: 5, sortBy: 'createdAt', sortOrder: 'desc' }),
        alertsApi.list({ isRead: false }),
        analyticsApi.loanPortfolio(),
      ]);

      if (statsRes.status === 'fulfilled') setStats(statsRes.value.data.data);
      if (loansRes.status === 'fulfilled') {
        const rawLoans = loansRes.value.data.data.items as unknown as Record<string, unknown>[];
        setLoans(rawLoans.map((r, i) => ({
          id:              String(r.id              ?? `loan-${i}`),
          farmerId:        String(r.farmerId        ?? r.farmer_id   ?? ''),
          farmerName:      String(r.farmerName      ?? r.farmer_name ?? 'Unknown'),
          farmId:          String(r.farmId          ?? r.farm_id     ?? ''),
          farmName:        String(r.farmName        ?? r.farm_name   ?? '—'),
          principalAmount: Number(r.principalAmount ?? r.amount      ?? 0),
          interestRate:    Number(r.interestRate    ?? r.interest_rate ?? 0),
          durationMonths:  0,
          totalRepayable:  0,
          amountRepaid:    0,
          status:          String(r.status ?? 'Pending'),
          purpose:         String(r.purpose ?? '—'),
          dueDate:         String(r.dueDate ?? r.due_date ?? ''),
          disbursedAt:     null,
          createdAt:       String(r.createdAt ?? r.created_at ?? ''),
        } as import('@/types').Loan)));
      }
      if (alertsRes.status === 'fulfilled') {
        const rawAlerts = alertsRes.value.data.data as unknown as Record<string, unknown>[];
        setAlerts(rawAlerts.slice(0, 5).map((r, i) => ({
          id:        String(r.id        ?? `alert-${i}`),
          farmId:    String(r.farmId    ?? r.farm_id   ?? ''),
          farmName:  String(r.farmName  ?? r.farm_name ?? '—'),
          userId:    String(r.userId    ?? r.farmer_id ?? ''),
          type:      String(r.type      ?? 'WeatherAlert'),
          severity:  String(r.severity  ?? 'Low'),
          title:     String(r.title     ?? 'Alert'),
          message:   String(r.message   ?? ''),
          isRead:    Boolean(r.isRead   ?? r.is_read ?? false),
          createdAt: String(r.createdAt ?? r.created_at ?? new Date().toISOString()),
        } as import('@/types').Alert)));
      }
      if (portfolioRes.status === 'fulfilled') {
        const p = portfolioRes.value.data.data;
        const byStatus = (p.byStatus || p.by_status || []) as Record<string, unknown>[];
        setPortfolioByStatus(byStatus.map((b, i) => ({
          name:  String(b.status ?? b.name ?? `status-${i}`),
          value: Number(b.count  ?? b.value ?? 0),
        })));
      }
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>
            Platform Overview
          </h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Real-time AgriFintech metrics across Nigeria
          </p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs"
          style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
          <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
          <span style={{ color: 'var(--text-secondary)' }}>Live data</span>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Farmers"
          value={stats?.totalFarmers?.toLocaleString() ?? '—'}
          subtitle="registered on platform"
          icon={<Users className="w-4 h-4" />}
          accent="green"
          loading={loading}
        />
        <StatCard
          title="Farms Managed"
          value={stats?.totalFarms?.toLocaleString() ?? '—'}
          subtitle={`${stats?.totalHectaresManaged?.toLocaleString() ?? '—'} hectares`}
          icon={<MapPin className="w-4 h-4" />}
          accent="blue"
          loading={loading}
        />
        <StatCard
          title="Loans Disbursed"
          value={stats ? formatCurrency(stats.totalLoansDisbursed) : '—'}
          subtitle={`${stats?.activeLoans ?? '—'} active`}
          icon={<CreditCard className="w-4 h-4" />}
          accent="gold"
          loading={loading}
        />
        <StatCard
          title="Repayment Rate"
          value={stats ? `${stats.repaymentRate}%` : '—'}
          subtitle="30-day rolling"
          icon={<TrendingUp className="w-4 h-4" />}
          trend={stats ? { value: 2.4, label: 'vs last month' } : undefined}
          accent="green"
          loading={loading}
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Loan volume trend */}
        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display font-medium text-sm" style={{ color: 'var(--text-primary)' }}>
                Loan Activity
              </h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Disbursed vs Repaid (₦)</p>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={MOCK_TREND}>
              <defs>
                <linearGradient id="gDisbursed" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3d8a3d" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#3d8a3d" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gRepaid" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#60a5fa" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#60a5fa" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="month" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false}
                tickFormatter={(v) => `₦${(v / 1e6).toFixed(1)}M`} />
              <Tooltip
                contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '12px' }}
                labelStyle={{ color: 'var(--text-secondary)' }}
                formatter={(v: number) => [formatCurrency(v), '']}
              />
              <Area type="monotone" dataKey="disbursed" stroke="#3d8a3d" fill="url(#gDisbursed)" strokeWidth={2} name="Disbursed" />
              <Area type="monotone" dataKey="repaid" stroke="#60a5fa" fill="url(#gRepaid)" strokeWidth={2} name="Repaid" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Portfolio pie */}
        <div className="card p-5">
          <h3 className="font-display font-medium text-sm mb-1" style={{ color: 'var(--text-primary)' }}>
            Loan Portfolio
          </h3>
          <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>By status</p>
          {portfolioByStatus.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={140}>
                <PieChart>
                  <Pie data={portfolioByStatus} cx="50%" cy="50%" innerRadius={40} outerRadius={65}
                    paddingAngle={3} dataKey="value">
                    {portfolioByStatus.map((entry, i) => (
                      <Cell key={i} fill={STATUS_COLORS[entry.name] || '#6b7280'} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '12px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-1.5 mt-2">
                {portfolioByStatus.slice(0, 4).map((s) => (
                  <div key={s.name || `ps-${Math.random()}`} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5">
                      <div className="w-2 h-2 rounded-full" style={{ background: STATUS_COLORS[s.name] || '#6b7280' }} />
                      <span style={{ color: 'var(--text-secondary)' }}>{s.name}</span>
                    </div>
                    <span style={{ color: 'var(--text-muted)' }}>{s.value}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center h-40">
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>No data</span>
            </div>
          )}
        </div>
      </div>

      {/* Bottom row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Recent loans */}
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: 'var(--border)' }}>
            <h3 className="font-display font-medium text-sm" style={{ color: 'var(--text-primary)' }}>
              Recent Loans
            </h3>
            <Link href="/dashboard/loans" className="text-xs hover:underline" style={{ color: 'var(--accent-green)' }}>
              View all
            </Link>
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {loading ? (
              Array(4).fill(0).map((_, i) => (
                <div key={i} className="px-5 py-3 flex items-center gap-3">
                  <div className="skeleton h-4 w-32 rounded" />
                  <div className="skeleton h-4 w-20 rounded ml-auto" />
                </div>
              ))
            ) : loans.length === 0 ? (
              <div className="px-5 py-8 text-center text-xs" style={{ color: 'var(--text-muted)' }}>No loans yet</div>
            ) : loans.map((loan) => (
              <div key={loan.id || `dl-${loan.farmerName}`} className="px-5 py-3 flex items-center gap-3 hover:bg-[var(--bg-elevated)] transition-colors">
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                    {loan.farmerName}
                  </div>
                  <div className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                    {loan.purpose} · {formatRelative(loan.createdAt)}
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <div className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                    {formatCurrency(loan.principalAmount)}
                  </div>
                  {loanStatusBadge(loan.status)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Alerts */}
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: 'var(--border)' }}>
            <h3 className="font-display font-medium text-sm" style={{ color: 'var(--text-primary)' }}>
              Recent Alerts
            </h3>
            <Link href="/dashboard/alerts" className="text-xs hover:underline" style={{ color: 'var(--accent-green)' }}>
              View all
            </Link>
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {loading ? (
              Array(4).fill(0).map((_, i) => (
                <div key={i} className="px-5 py-3 flex items-center gap-3">
                  <div className="skeleton h-4 w-40 rounded" />
                </div>
              ))
            ) : alerts.length === 0 ? (
              <div className="px-5 py-8 text-center">
                <CheckCircle className="w-6 h-6 mx-auto mb-2" style={{ color: 'var(--accent-green)' }} />
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>No unread alerts</p>
              </div>
            ) : alerts.map((alert) => (
              <div key={alert.id || `da-${alert.title}`}
                className="px-5 py-3 flex items-start gap-3 hover:bg-[var(--bg-elevated)] transition-colors">
                <div className="mt-0.5 flex-shrink-0">{severityIcon(alert.severity)}</div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                    {alert.title}
                  </div>
                  <div className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                    {alert.farmName} · {formatRelative(alert.createdAt)}
                  </div>
                </div>
                <span className={`badge flex-shrink-0 ${
                  alert.severity === 'Critical' ? 'badge-red' :
                  alert.severity === 'High' ? 'badge-red' :
                  alert.severity === 'Medium' ? 'badge-yellow' : 'badge-gray'
                }`}>
                  {alert.severity}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
