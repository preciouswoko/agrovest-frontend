'use client';

import { useEffect, useState } from 'react';
import { analyticsApi, formatCurrency } from '@/lib/api';
import type { LoanPortfolioStats, FarmsByState } from '@/types';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, RadarChart, Radar, PolarGrid, PolarAngleAxis,
} from 'recharts';
import { TrendingUp, BarChart3 } from 'lucide-react';

const COLORS = ['#4ade80', '#60a5fa', '#eab308', '#f87171', '#a78bfa', '#fb923c'];

// Normalise LoanPortfolioStats — accept both camelCase and snake_case
function normalisePortfolio(raw: Record<string, unknown>): LoanPortfolioStats {
  return {
    totalDisbursed: Number(raw.totalDisbursed ?? raw.total_disbursed ?? 0),
    activeLoans:    Number(raw.activeLoans    ?? raw.active_loans    ?? 0),
    defaultRate:    Number(raw.defaultRate    ?? raw.default_rate    ?? 0),
    repaymentRate:  Number(raw.repaymentRate  ?? raw.repayment_rate  ?? 0),
    avgLoanSize:    Number(raw.avgLoanSize    ?? raw.avg_loan_size   ?? 0),
    byStatus: ((raw.byStatus ?? raw.by_status ?? []) as Record<string, unknown>[]).map(s => ({
      status: String(s.status ?? ''),
      count:  Number(s.count  ?? 0),
      amount: Number(s.amount ?? 0),
    })),
  };
}

// Normalise FarmsByState — accept both camelCase and snake_case
function normaliseFarmByState(raw: Record<string, unknown>): FarmsByState {
  return {
    state:         String(raw.state                                       ?? ''),
    farmCount:     Number(raw.farmCount    ?? raw.farm_count              ?? 0),
    totalHectares: Number(raw.totalHectares ?? raw.total_hectares         ?? 0),
    avgNdvi:       Number(raw.avgNdvi      ?? raw.avg_ndvi ?? raw.avg_ndvi_score ?? 0),
  };
}

export default function AnalyticsPage() {
  const [portfolio,    setPortfolio]    = useState<LoanPortfolioStats | null>(null);
  const [farmsByState, setFarmsByState] = useState<FarmsByState[]>([]);
  const [loading,      setLoading]      = useState(true);

  useEffect(() => {
    Promise.allSettled([
      analyticsApi.loanPortfolio(),
      analyticsApi.farmsByState(),
    ]).then(([p, f]) => {
      if (p.status === 'fulfilled') {
        const raw = p.value.data.data as unknown as Record<string, unknown>;
        setPortfolio(normalisePortfolio(raw));
      }
      if (f.status === 'fulfilled') {
        const rows = p.value.status === 'fulfilled'
          ? (f.value.data.data as unknown as Record<string, unknown>[]).map(normaliseFarmByState)
          : [];
        setFarmsByState(
          (f.value.data.data as unknown as Record<string, unknown>[]).map(normaliseFarmByState)
        );
      }
      setLoading(false);
    });
  }, []);

  const radarData = farmsByState.slice(0, 6).map(s => ({
    state:    s.state,
    farms:    s.farmCount,
    hectares: Math.round((s.totalHectares ?? 0) / 100),
    ndvi:     Math.round((s.avgNdvi ?? 0) * 100),
  }));

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>
          Analytics
        </h1>
        <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
          Portfolio performance and geographic distribution
        </p>
      </div>

      {/* Portfolio KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Disbursed', value: portfolio ? formatCurrency(portfolio.totalDisbursed) : '—', accent: '#4ade80' },
          { label: 'Active Loans',   value: portfolio?.activeLoans?.toLocaleString()              ?? '—', accent: '#60a5fa' },
          { label: 'Default Rate',   value: portfolio ? `${(portfolio.defaultRate ?? 0).toFixed(1)}%` : '—', accent: '#f87171' },
          { label: 'Avg Loan Size',  value: portfolio ? formatCurrency(portfolio.avgLoanSize)     : '—', accent: '#eab308' },
        ].map(({ label, value, accent }) => (
          <div key={label} className="card p-5">
            <p className="text-xs font-medium uppercase tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
              {label}
            </p>
            <p className="font-display text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>
              {value}
            </p>
            <div className="mt-3 h-0.5 rounded-full" style={{ background: `${accent}30` }}>
              <div className="h-full rounded-full w-2/3" style={{ background: accent }} />
            </div>
          </div>
        ))}
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Loans by status */}
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="w-4 h-4" style={{ color: 'var(--accent-green)' }} />
            <h3 className="font-display font-medium text-sm" style={{ color: 'var(--text-primary)' }}>
              Loans by status
            </h3>
          </div>
          {loading ? (
            <div className="skeleton h-52 rounded" />
          ) : (
            <ResponsiveContainer width="100%" height={210}>
              <BarChart data={portfolio?.byStatus ?? []} barSize={28}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="status" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '12px' }}
                  formatter={(v: number, name: string) => [
                    name === 'amount' ? formatCurrency(v) : v,
                    name === 'amount' ? 'Total Amount' : 'Count',
                  ]}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {(portfolio?.byStatus ?? []).map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Farms by state */}
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-4 h-4" style={{ color: 'var(--accent-green)' }} />
            <h3 className="font-display font-medium text-sm" style={{ color: 'var(--text-primary)' }}>
              Farms by state
            </h3>
          </div>
          {loading ? (
            <div className="skeleton h-52 rounded" />
          ) : (
            <ResponsiveContainer width="100%" height={210}>
              <BarChart data={farmsByState.slice(0, 8)} layout="vertical" barSize={14}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                <XAxis type="number" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="state" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} width={55} />
                <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '12px' }} />
                <Bar dataKey="farmCount" name="Farms" fill="#4ade80" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Radar + Pie */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card p-5">
          <h3 className="font-display font-medium text-sm mb-1" style={{ color: 'var(--text-primary)' }}>
            State performance radar
          </h3>
          <p className="text-xs mb-3" style={{ color: 'var(--text-muted)' }}>
            Farms · Hectares (×100) · Avg NDVI (×100)
          </p>
          {loading ? (
            <div className="skeleton h-48 rounded" />
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <RadarChart data={radarData}>
                <PolarGrid stroke="var(--border)" />
                <PolarAngleAxis dataKey="state" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                <Radar name="Farms" dataKey="farms" stroke="#4ade80" fill="#4ade80" fillOpacity={0.15} />
                <Radar name="NDVI"  dataKey="ndvi"  stroke="#60a5fa" fill="#60a5fa" fillOpacity={0.1} />
                <Legend wrapperStyle={{ fontSize: '12px', color: 'var(--text-muted)' }} />
                <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '12px' }} />
              </RadarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="card p-5">
          <h3 className="font-display font-medium text-sm mb-4" style={{ color: 'var(--text-primary)' }}>
            Loan volume by status (₦)
          </h3>
          {loading ? (
            <div className="skeleton h-48 rounded" />
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={portfolio?.byStatus ?? []} cx="50%" cy="50%"
                  outerRadius={75} paddingAngle={3} dataKey="amount">
                  {(portfolio?.byStatus ?? []).map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Legend formatter={value => <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>{value}</span>} />
                <Tooltip
                  contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '12px' }}
                  formatter={(v: number) => [formatCurrency(v), 'Amount']}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Geographic breakdown table */}
      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b" style={{ borderColor: 'var(--border)' }}>
          <h3 className="font-display font-medium text-sm" style={{ color: 'var(--text-primary)' }}>
            Geographic breakdown
          </h3>
        </div>
        <table className="w-full">
          <thead style={{ background: 'var(--bg-elevated)', borderBottom: '1px solid var(--border)' }}>
            <tr>
              {['State', 'Farms', 'Total hectares', 'Avg NDVI', 'Health'].map(h => (
                <th key={h} className="th">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array(5).fill(0).map((_, i) => (
                <tr key={i} className="table-row">
                  {Array(5).fill(0).map((_, j) => (
                    <td key={j} className="td"><div className="skeleton h-4 w-16 rounded" /></td>
                  ))}
                </tr>
              ))
            ) : farmsByState.length === 0 ? (
              <tr>
                <td colSpan={5} className="td text-center py-8" style={{ color: 'var(--text-muted)' }}>
                  No state data available
                </td>
              </tr>
            ) : farmsByState.map(row => {
              const ndvi    = row.avgNdvi       ?? 0;
              const hectares = row.totalHectares ?? 0;
              return (
                <tr key={row.state} className="table-row">
                  <td className="td font-medium" style={{ color: 'var(--text-primary)' }}>{row.state}</td>
                  <td className="td">{row.farmCount ?? 0}</td>
                  <td className="td">{hectares.toFixed(1)} ha</td>
                  <td className="td font-mono text-xs">{ndvi.toFixed(3)}</td>
                  <td className="td">
                    <div className="flex items-center gap-2">
                      <div className="w-20 h-1.5 rounded-full" style={{ background: 'var(--bg-elevated)' }}>
                        <div className="h-full rounded-full"
                          style={{
                            width: `${Math.min(ndvi * 100, 100)}%`,
                            background: ndvi >= 0.5 ? 'var(--accent-green)' : ndvi >= 0.3 ? '#eab308' : '#ef4444',
                          }} />
                      </div>
                      <span className={`badge ${ndvi >= 0.5 ? 'badge-green' : ndvi >= 0.3 ? 'badge-yellow' : 'badge-red'} text-xs`}>
                        {ndvi >= 0.5 ? 'Good' : ndvi >= 0.3 ? 'Fair' : 'Poor'}
                      </span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
