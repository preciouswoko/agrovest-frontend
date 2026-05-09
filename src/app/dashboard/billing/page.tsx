'use client';

import { useEffect, useState, useCallback } from 'react';
import { apiClient } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import {
  CreditCard, FileText, CheckCircle, Clock, AlertCircle,
  RefreshCw, Download, Calendar, TrendingUp
} from 'lucide-react';
import toast from 'react-hot-toast';
import clsx from 'clsx';

interface Sub { plan: string; status: string; amountNgn: number; expiresAt: string; startedAt: string; autoRenew: boolean; isActive: boolean; daysRemaining: number }
interface Bill { id: string; eventType: string; entityRef: string; amountNgn: number; commissionPct?: number; status: string; invoiceNumber: string; paymentMethod?: string; paidAt?: string; dueDate?: string; createdAt: string }
interface Summary { totalPaidNgn: number; outstandingNgn: number; pendingInvoices: number; totalInvoices: number; recentEvents: Bill[] }

function formatNgn(n: number) {
  return `₦${n.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
function formatDate(s: string) {
  return new Date(s).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function statusBadge(s: string) {
  const m: Record<string, string> = { Paid: 'badge-green', Pending: 'badge-yellow', Failed: 'badge-red', Refunded: 'badge-blue', Waived: 'badge-gray' };
  return <span className={`badge ${m[s] ?? 'badge-gray'} text-xs`}>{s}</span>;
}

function subStatusBadge(s: string) {
  const m: Record<string, string> = { Active: 'badge-green', Trial: 'badge-blue', Expired: 'badge-red', Cancelled: 'badge-gray', Suspended: 'badge-yellow' };
  return <span className={`badge ${m[s] ?? 'badge-gray'}`}>{s}</span>;
}

function eventTypeLabel(t: string) {
  const m: Record<string, string> = {
    SurveyFee: '📐 Survey fee', MarketplaceCommission: '🛒 Commission',
    LoanCommission: '💰 Loan commission', SubscriptionCharge: '📅 Subscription',
    SubscriptionRenewal: '🔄 Renewal', Refund: '↩ Refund', ManualCredit: '✓ Credit',
  };
  return m[t] ?? t;
}

export default function BillingPage() {
  const { user } = useAuthStore();
  const [sub,     setSub]     = useState<Sub | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [bills,   setBills]   = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);
  const [page,    setPage]    = useState(1);
  const [tab,     setTab]     = useState<'overview' | 'invoices' | 'subscription'>('overview');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [subRes, sumRes, histRes] = await Promise.allSettled([
        apiClient.get('/billing/subscription'),
        apiClient.get('/billing/summary'),
        apiClient.get('/billing/history', { params: { page, pageSize: 20 } }),
      ]);
      if (subRes.status === 'fulfilled' && subRes.value.data.success) setSub(subRes.value.data.data);
      if (sumRes.status === 'fulfilled' && sumRes.value.data.success) setSummary(sumRes.value.data.data);
      if (histRes.status === 'fulfilled' && histRes.value.data.success) setBills(histRes.value.data.data);
    } catch { toast.error('Failed to load billing data'); }
    setLoading(false);
  }, [page]);

  useEffect(() => { load(); }, [load]);

  const cancelSub = async () => {
    if (!confirm('Cancel your subscription? You will keep access until the period ends.')) return;
    try {
      await apiClient.post('/billing/subscription/cancel');
      toast.success('Subscription cancelled');
      load();
    } catch { toast.error('Failed to cancel subscription'); }
  };

  const downloadInvoice = (invoiceNumber: string) => {
    window.open(`/api/billing/invoice/${invoiceNumber}/html`, '_blank');
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>Billing</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Subscription, invoices and payment history
          </p>
        </div>
        <button onClick={load} className="btn-ghost"><RefreshCw className="w-4 h-4" /></button>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { icon: <TrendingUp className="w-4 h-4" />, label: 'Total paid', value: summary ? formatNgn(summary.totalPaidNgn) : '—', color: '#4ade80' },
          { icon: <AlertCircle className="w-4 h-4" />, label: 'Outstanding', value: summary ? formatNgn(summary.outstandingNgn) : '—', color: '#f97316' },
          { icon: <Clock className="w-4 h-4" />, label: 'Pending invoices', value: summary?.pendingInvoices?.toString() ?? '—', color: '#eab308' },
          { icon: <FileText className="w-4 h-4" />, label: 'Total invoices', value: summary?.totalInvoices?.toString() ?? '—', color: '#60a5fa' },
        ].map(({ icon, label, value, color }) => (
          <div key={label} className="card p-4">
            <div className="flex items-center gap-2 mb-1" style={{ color }}>
              {icon}
              <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>{label}</span>
            </div>
            <div className="font-display font-semibold text-xl" style={{ color: 'var(--text-primary)' }}>{value}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b" style={{ borderColor: 'var(--border)' }}>
        {([['overview','Overview'],['subscription','Subscription'],['invoices','All invoices']] as [typeof tab, string][]).map(([t, label]) => (
          <button key={t} onClick={() => setTab(t)}
            className={clsx('px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-all', tab === t ? 'border-forest-500' : 'border-transparent')}
            style={{ color: tab === t ? 'var(--accent-green)' : 'var(--text-muted)' }}>
            {label}
          </button>
        ))}
      </div>

      {/* Overview tab */}
      {tab === 'overview' && (
        <div className="space-y-4">
          {/* Subscription quick view */}
          {sub && (
            <div className="card p-5 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ background: 'rgba(74,222,128,0.1)', border: '1px solid rgba(74,222,128,0.3)' }}>
                  <CreditCard className="w-6 h-6" style={{ color: '#4ade80' }} />
                </div>
                <div>
                  <div className="font-display font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {sub.plan} Plan {subStatusBadge(sub.status)}
                  </div>
                  <div className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    {formatNgn(sub.amountNgn)}/month · {sub.daysRemaining} days remaining
                  </div>
                  <div className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                    Expires {formatDate(sub.expiresAt)}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {sub.isActive && sub.status !== 'Cancelled' && (
                  <button onClick={cancelSub} className="btn-secondary text-xs py-1.5">Cancel</button>
                )}
              </div>
            </div>
          )}

          {/* Fee schedule */}
          <div className="card p-5">
            <h3 className="font-medium text-sm mb-3" style={{ color: 'var(--text-primary)' }}>AgroVest fee schedule</h3>
            <div className="space-y-2">
              {[
                { service: 'Land Survey (per survey)', fee: '₦50,000 flat', note: 'Charged on approval' },
                { service: 'Marketplace sales commission', fee: '10% of sale price', note: 'Charged to seller' },
                { service: 'Loan origination commission', fee: '10% of loan amount', note: 'Charged to borrower' },
                { service: 'Monthly subscription', fee: '₦2,000/month', note: '30-day free trial' },
              ].map(({ service, fee, note }) => (
                <div key={service} className="flex items-center justify-between py-2 border-b text-sm" style={{ borderColor: 'var(--border)' }}>
                  <div>
                    <div style={{ color: 'var(--text-primary)' }}>{service}</div>
                    <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{note}</div>
                  </div>
                  <span className="font-mono font-medium" style={{ color: '#4ade80' }}>{fee}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Recent invoices */}
          {summary?.recentEvents && summary.recentEvents.length > 0 && (
            <div className="card overflow-hidden">
              <div className="px-5 py-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
                <h3 className="font-medium text-sm" style={{ color: 'var(--text-primary)' }}>Recent activity</h3>
                <button onClick={() => setTab('invoices')} className="text-xs" style={{ color: 'var(--accent-green)' }}>View all →</button>
              </div>
              {summary.recentEvents.map((b, i) => (
                <div key={`recent-${b.id || i}`} className="flex items-center gap-3 px-5 py-3 border-b hover:bg-[var(--bg-elevated)]" style={{ borderColor: 'var(--border)' }}>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>{eventTypeLabel(b.eventType)}</div>
                    <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{b.entityRef} · {b.invoiceNumber}</div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className="font-mono text-sm font-medium" style={{ color: b.amountNgn < 0 ? '#4ade80' : 'var(--text-primary)' }}>
                      {b.amountNgn < 0 ? '+' : ''}{formatNgn(Math.abs(b.amountNgn))}
                    </div>
                    {statusBadge(b.status)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Subscription tab */}
      {tab === 'subscription' && sub && (
        <div className="space-y-4">
          <div className="card p-6">
            <div className="flex items-center gap-4 mb-5">
              <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl" style={{ background: 'rgba(74,222,128,0.1)', border: '1px solid rgba(74,222,128,0.3)' }}>
                🌿
              </div>
              <div>
                <h2 className="font-display text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {sub.plan} Plan
                </h2>
                {subStatusBadge(sub.status)}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {[
                ['Monthly price',  formatNgn(sub.amountNgn)],
                ['Status',         sub.status],
                ['Started',        formatDate(sub.startedAt)],
                ['Expires',        formatDate(sub.expiresAt)],
                ['Days remaining', sub.daysRemaining.toString()],
                ['Auto-renew',     sub.autoRenew ? 'On' : 'Off'],
              ].map(([l, v]) => (
                <div key={l} className="py-2 border-b text-sm" style={{ borderColor: 'var(--border)' }}>
                  <span style={{ color: 'var(--text-muted)' }}>{l}: </span>
                  <span className="font-medium" style={{ color: 'var(--text-primary)' }}>{v}</span>
                </div>
              ))}
            </div>
            <div className="mt-5 flex gap-3">
              {sub.isActive && sub.status !== 'Cancelled' && (
                <button onClick={cancelSub} className="btn-secondary text-sm">Cancel subscription</button>
              )}
            </div>
            <div className="mt-4 rounded-lg p-3 text-xs" style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}>
              <strong style={{ color: 'var(--text-secondary)' }}>Standard plan includes:</strong> Full platform access · Farm monitoring · Loan management · Norm AI agronomist · Marketplace · Offline sync · Survey tools
            </div>
          </div>
        </div>
      )}

      {/* All invoices tab */}
      {tab === 'invoices' && (
        <div className="card overflow-hidden">
          <table className="w-full">
            <thead style={{ background: 'var(--bg-elevated)', borderBottom: '1px solid var(--border)' }}>
              <tr>{['Invoice','Type','Description','Amount','Status','Date','Action'].map(h => <th key={h} className="th">{h}</th>)}</tr>
            </thead>
            <tbody>
              {loading ? Array(6).fill(0).map((_, i) => (
                <tr key={`sk-${i}`} className="table-row">
                  {Array(7).fill(0).map((_, j) => <td key={j} className="td"><div className="skeleton h-4 w-20 rounded" /></td>)}
                </tr>
              )) : bills.length === 0 ? (
                <tr><td colSpan={7} className="td text-center py-10" style={{ color: 'var(--text-muted)' }}>No billing history yet</td></tr>
              ) : bills.map((b, idx) => (
                <tr key={`bill-${b.id || idx}`} className="table-row">
                  <td className="td font-mono text-xs" style={{ color: 'var(--accent-green)' }}>{b.invoiceNumber}</td>
                  <td className="td text-xs">{eventTypeLabel(b.eventType)}</td>
                  <td className="td text-xs max-w-40 truncate" style={{ color: 'var(--text-muted)' }}>{b.entityRef}</td>
                  <td className="td font-mono text-xs font-medium" style={{ color: b.amountNgn < 0 ? '#4ade80' : 'var(--text-primary)' }}>
                    {b.amountNgn < 0 ? '+' : ''}{formatNgn(Math.abs(b.amountNgn))}
                    {b.commissionPct && <div className="text-xs font-normal" style={{ color: 'var(--text-muted)' }}>{b.commissionPct}%</div>}
                  </td>
                  <td className="td">{statusBadge(b.status)}</td>
                  <td className="td text-xs" style={{ color: 'var(--text-muted)' }}>{formatDate(b.createdAt)}</td>
                  <td className="td">
                    <button onClick={() => downloadInvoice(b.invoiceNumber)} className="btn-ghost text-xs py-1">
                      <Download className="w-3.5 h-3.5" /> Invoice
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {bills.length >= 20 && (
            <div className="flex gap-2 px-5 py-3 border-t" style={{ borderColor: 'var(--border)' }}>
              <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="btn-secondary py-1 px-3 text-xs">Previous</button>
              <button onClick={() => setPage(p => p + 1)} className="btn-secondary py-1 px-3 text-xs">Next</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
