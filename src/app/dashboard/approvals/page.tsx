'use client';

import { useEffect, useState, useCallback } from 'react';
import { apiClient } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { CheckCircle, XCircle, Clock, Eye, RefreshCw, Shield, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import clsx from 'clsx';

const ENTITY_TYPES = ['All','Product','Loan','Survey','UserRegistration','AgentVerification'];

interface Approval {
  id: string; entityType: string; entityId: string; entityRef: string;
  submittedByName: string; submittedByEmail: string;
  status: string; notes?: string; rejectionReason?: string;
  submittedAt: string; reviewedAt?: string;
}

function entityIcon(type: string) {
  const m: Record<string, string> = { Product:'🛒', Loan:'💰', Survey:'📐', UserRegistration:'👤', AgentVerification:'🧑‍🌾', OrderDispute:'⚠️' };
  return m[type] ?? '📋';
}

function statusBadge(s: string) {
  const m: Record<string, string> = { Pending:'badge-yellow', Approved:'badge-green', Rejected:'badge-red', UnderReview:'badge-blue', Suspended:'badge-gray' };
  return <span className={`badge ${m[s] ?? 'badge-gray'} text-xs`}>{s}</span>;
}

interface ReviewModalProps { approval: Approval; onClose: () => void; onSuccess: () => void }

function ReviewModal({ approval, onClose, onSuccess }: ReviewModalProps) {
  const [decision, setDecision] = useState<'approve'|'reject'|'review'|'suspend'>('approve');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((decision === 'reject' || decision === 'suspend') && !reason.trim())
      return toast.error('Please provide a reason for rejection/suspension');
    setLoading(true);
    try {
      const { data } = await apiClient.post(`/approvals/${approval.id}/review`, { decision, rejectionReason: reason || null });
      if (data.success) { toast.success(`Approval ${decision}d successfully`); onSuccess(); }
      else toast.error(data.message ?? 'Review failed');
    } catch { toast.error('Failed to submit review'); }
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)' }}>
      <div className="card w-full max-w-md" style={{ background: 'var(--bg-card)' }}>
        <div className="p-5 border-b" style={{ borderColor: 'var(--border)' }}>
          <div className="font-display font-semibold text-sm mb-1" style={{ color: 'var(--text-primary)' }}>
            Review {entityIcon(approval.entityType)} {approval.entityType}
          </div>
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {approval.entityRef} · Submitted by {approval.submittedByName}
          </div>
        </div>
        <form onSubmit={submit} className="p-5 space-y-4">
          <div>
            <label className="label">Decision *</label>
            <div className="grid grid-cols-2 gap-2">
              {([
                { v:'approve' as const, label:'✓ Approve', color:'#2d6e2d', light:'rgba(45,110,45,0.1)' },
                { v:'reject'  as const, label:'✗ Reject',  color:'#ef4444', light:'rgba(239,68,68,0.1)' },
                { v:'review'  as const, label:'👁 Under review', color:'#3b82f6', light:'rgba(59,130,246,0.1)' },
                { v:'suspend' as const, label:'⏸ Suspend', color:'#f97316', light:'rgba(249,115,22,0.1)' },
              ] as {v: typeof decision; label: string; color: string; light: string}[]).map(o => (
                <button key={o.v} type="button" onClick={() => setDecision(o.v)}
                  className="py-2.5 px-3 rounded-lg text-sm font-medium border transition-all text-left"
                  style={{ borderColor: decision === o.v ? o.color : 'var(--border)', background: decision === o.v ? o.light : 'var(--bg-elevated)', color: decision === o.v ? o.color : 'var(--text-muted)' }}>
                  {o.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label">{decision === 'approve' ? 'Notes (optional)' : 'Reason *'}</label>
            <textarea className="input min-h-[72px] resize-none" value={reason}
              onChange={e => setReason(e.target.value)}
              placeholder={decision === 'approve' ? 'Approval notes…' : 'Explain the reason…'} />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="btn-secondary flex-1 justify-center">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1 justify-center">
              {loading ? 'Submitting…' : 'Submit decision'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ApprovalsPage() {
  const { user } = useAuthStore();
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [typeFilter, setTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('Pending');
  const [reviewing,  setReviewing] = useState<Approval | null>(null);
  const [page, setPage] = useState(1);

  const isAdmin = user?.role?.toLowerCase() === 'admin' || user?.role?.toLowerCase() === 'superadmin';

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const endpoint = statusFilter === 'Pending' ? '/approvals/pending' : '/approvals';
      const { data } = await apiClient.get(endpoint, {
        params: { entityType: typeFilter !== 'All' ? typeFilter : undefined, status: statusFilter !== 'Pending' ? statusFilter : undefined, page, pageSize: 30 }
      });
      if (data.success) setApprovals(data.data as Approval[]);
    } catch { toast.error('Failed to load approvals'); }
    setLoading(false);
  }, [typeFilter, statusFilter, page]);

  useEffect(() => { load(); }, [load]);

  if (!isAdmin) return (
    <div className="p-6 text-center">
      <Shield className="w-10 h-10 mx-auto mb-3 opacity-20" />
      <p className="font-medium" style={{ color: 'var(--text-primary)' }}>Admin access required</p>
    </div>
  );

  const counts: Record<string, number> = {};
  ENTITY_TYPES.slice(1).forEach(t => { counts[t] = approvals.filter(a => a.entityType === t).length; });
  const pending = approvals.filter(a => a.status === 'Pending').length;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>
            Approval queue
          </h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {pending > 0 ? <span style={{ color: '#f97316' }}>{pending} pending review</span> : 'All items reviewed'}
            {' · Review products, surveys, and user registrations'}
          </p>
        </div>
        <button onClick={load} className="btn-ghost"><RefreshCw className="w-4 h-4" /></button>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-3">
        <div className="flex gap-1">
          {['Pending','Approved','Rejected','All'].map(s => (
            <button key={s} onClick={() => { setStatusFilter(s); setPage(1); }}
              className={clsx('px-3 py-1.5 rounded-lg text-xs font-medium transition-all', statusFilter === s ? 'text-white' : '')}
              style={{ background: statusFilter === s ? (s === 'Pending' ? '#f97316' : s === 'Approved' ? '#2d6e2d' : s === 'Rejected' ? '#ef4444' : 'var(--bg-elevated)') : 'var(--bg-elevated)', color: statusFilter === s ? 'white' : 'var(--text-muted)' }}>
              {s}
            </button>
          ))}
        </div>
        <select className="input w-auto" value={typeFilter} onChange={e => { setTypeFilter(e.target.value); setPage(1); }}>
          {ENTITY_TYPES.map(t => <option key={t} value={t}>{t === 'All' ? 'All types' : t}</option>)}
        </select>
      </div>

      {/* Approval list */}
      <div className="card overflow-hidden">
        <table className="w-full">
          <thead style={{ background: 'var(--bg-elevated)', borderBottom: '1px solid var(--border)' }}>
            <tr>{['Type','Item','Submitted by','Submitted','Status','Actions'].map(h => <th key={h} className="th">{h}</th>)}</tr>
          </thead>
          <tbody>
            {loading ? Array(6).fill(0).map((_, i) => (
              <tr key={`sk-${i}`} className="table-row">
                {Array(6).fill(0).map((_, j) => <td key={j} className="td"><div className="skeleton h-4 w-24 rounded" /></td>)}
              </tr>
            )) : approvals.length === 0 ? (
              <tr>
                <td colSpan={6} className="td text-center py-12">
                  <CheckCircle className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  <p style={{ color: 'var(--text-muted)' }}>No items to review</p>
                </td>
              </tr>
            ) : approvals.map((a, idx) => (
              <tr key={`appr-${a.id || idx}`} className="table-row">
                <td className="td">
                  <span className="text-lg mr-1">{entityIcon(a.entityType)}</span>
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{a.entityType}</span>
                </td>
                <td className="td">
                  <div className="font-medium text-sm" style={{ color: 'var(--text-primary)' }}>{a.entityRef}</div>
                  <div className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>{a.entityId?.slice(0, 8)}…</div>
                </td>
                <td className="td">
                  <div className="text-sm" style={{ color: 'var(--text-secondary)' }}>{a.submittedByName}</div>
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{a.submittedByEmail}</div>
                </td>
                <td className="td text-xs" style={{ color: 'var(--text-muted)' }}>
                  {new Date(a.submittedAt).toLocaleDateString('en-GB')}
                </td>
                <td className="td">{statusBadge(a.status)}</td>
                <td className="td">
                  {a.status === 'Pending' || a.status === 'UnderReview' ? (
                    <div className="flex items-center gap-1">
                      <button onClick={() => setReviewing(a)}
                        className="flex items-center gap-1 px-2 py-1 rounded text-xs border hover:bg-[var(--bg-elevated)] transition-colors"
                        style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                        <Eye className="w-3.5 h-3.5" /> Review
                      </button>
                    </div>
                  ) : (
                    <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {a.reviewedAt ? new Date(a.reviewedAt).toLocaleDateString('en-GB') : '—'}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {reviewing && (
        <ReviewModal approval={reviewing} onClose={() => setReviewing(null)} onSuccess={() => { setReviewing(null); load(); }} />
      )}
    </div>
  );
}
