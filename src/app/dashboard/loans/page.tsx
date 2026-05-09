'use client';

import { useEffect, useState, useCallback } from 'react';
import { loansApi, formatCurrency, formatDate } from '@/lib/api';
import type { Loan, SortOrder } from '@/types';
import { Search, ChevronUp, ChevronDown, CreditCard, CheckCircle, XCircle, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';

const STATUSES = ['All', 'Pending', 'UnderReview', 'Approved', 'Disbursed', 'Repaying', 'Repaid', 'Defaulted', 'Rejected'];

function normaliseLoan(r: Record<string, unknown>, idx: number): Loan {
  return {
    id:              String(r.id                                              ?? `loan-${idx}`),
    farmerId:        String(r.farmerId        ?? r.farmer_id                  ?? ''),
    farmerName:      String(r.farmerName      ?? r.farmer_name                ?? 'Unknown'),
    farmId:          String(r.farmId          ?? r.farm_id                    ?? ''),
    farmName:        String(r.farmName        ?? r.farm_name                  ?? '—'),
    principalAmount: Number(r.principalAmount ?? r.amount                     ?? 0),
    interestRate:    Number(r.interestRate    ?? r.interest_rate              ?? 0),
    durationMonths:  Number(r.durationMonths  ?? r.duration_months            ?? 0),
    totalRepayable:  Number(r.totalRepayable  ?? r.total_repayable            ?? 0),
    amountRepaid:    Number(r.amountRepaid    ?? r.amount_repaid              ?? 0),
    status:          String(r.status                                          ?? 'Pending') as Loan['status'],
    purpose:         String(r.purpose                                         ?? '—'),
    dueDate:         String(r.dueDate         ?? r.due_date                   ?? ''),
    disbursedAt:     (r.disbursedAt           ?? r.disbursed_at               ?? null) as string | null,
    createdAt:       String(r.createdAt       ?? r.created_at                 ?? ''),
  };
}

function statusBadge(s: string) {
  const m: Record<string, string> = {
    Pending: 'badge-yellow', UnderReview: 'badge-yellow', Approved: 'badge-green',
    Disbursed: 'badge-blue', Repaying: 'badge-blue', Repaid: 'badge-gray',
    Defaulted: 'badge-red', Rejected: 'badge-red',
  };
  return <span className={`badge ${m[s] || 'badge-gray'}`}>{s}</span>;
}

type SortField = 'principalAmount' | 'createdAt' | 'dueDate' | 'status' | 'interestRate';

export default function LoansPage() {
  const [loans,        setLoans]        = useState<Loan[]>([]);
  const [total,        setTotal]        = useState(0);
  const [page,         setPage]         = useState(1);
  const [loading,      setLoading]      = useState(true);
  const [search,       setSearch]       = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy,       setSortBy]       = useState<SortField>('createdAt');
  const [sortOrder,    setSortOrder]    = useState<SortOrder>('desc');
  const [approving,    setApproving]    = useState<string | null>(null);
  const pageSize = 10;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await loansApi.list({
        page, pageSize,
        status:    statusFilter !== 'All' ? statusFilter : undefined,
        sortBy,    sortOrder,
      });
      if (data.success) {
        let items = (data.data.items as unknown as Record<string, unknown>[])
          .map((r, i) => normaliseLoan(r, i))
          .filter((l, i, arr) => arr.findIndex(x => x.id === l.id) === i);
        if (search) {
          const q = search.toLowerCase();
          items = items.filter(l =>
            l.farmerName.toLowerCase().includes(q) ||
            l.farmName.toLowerCase().includes(q) ||
            l.purpose.toLowerCase().includes(q)
          );
        }
        setLoans(items);
        setTotal(data.data.totalCount);
      }
    } catch { toast.error('Failed to load loans'); }
    setLoading(false);
  }, [page, statusFilter, sortBy, sortOrder, search]);

  useEffect(() => { load(); }, [load]);

  const handleApprove = async (id: string, approved: boolean) => {
    setApproving(id);
    try {
      await loansApi.approve(id, approved);
      toast.success(approved ? 'Loan approved ✓' : 'Loan rejected');
      load();
    } catch { toast.error('Action failed'); }
    setApproving(null);
  };

  const handleSort = (field: SortField) => {
    if (sortBy === field) setSortOrder(o => o === 'asc' ? 'desc' : 'asc');
    else { setSortBy(field); setSortOrder('desc'); }
  };

  const SortIcon = ({ field }: { field: SortField }) =>
    sortBy === field
      ? sortOrder === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
      : <ChevronDown className="w-3 h-3 opacity-30" />;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>Loans</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {total.toLocaleString()} loan applications
          </p>
        </div>
        <button onClick={load} className="btn-ghost"><RefreshCw className="w-4 h-4" /> Refresh</button>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--text-muted)' }} />
          <input className="input pl-9" placeholder="Search farmer, farm, purpose…"
            value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <select className="input w-auto" value={statusFilter}
          onChange={e => { setStatusFilter(e.target.value); setPage(1); }}>
          {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <div className="card overflow-hidden">
        <table className="w-full">
          <thead style={{ background: 'var(--bg-elevated)', borderBottom: '1px solid var(--border)' }}>
            <tr>
              {[
                { label: 'Farmer / Farm', f: null },
                { label: 'Purpose',       f: null },
                { label: 'Principal',     f: 'principalAmount' as SortField },
                { label: 'Interest',      f: 'interestRate'    as SortField },
                { label: 'Status',        f: 'status'          as SortField },
                { label: 'Due date',      f: 'dueDate'         as SortField },
                { label: 'Applied',       f: 'createdAt'       as SortField },
                { label: 'Actions',       f: null },
              ].map(({ label, f }) => (
                <th key={label} className="th">
                  {f ? (
                    <button onClick={() => handleSort(f)} className="flex items-center gap-1 hover:opacity-80">
                      {label} <SortIcon field={f} />
                    </button>
                  ) : label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array(8).fill(0).map((_, i) => (
                <tr key={`skeleton-${i}`} className="table-row">
                  {Array(8).fill(0).map((_, j) => (
                    <td key={`sk-${i}-${j}`} className="td"><div className="skeleton h-4 rounded w-20" /></td>
                  ))}
                </tr>
              ))
            ) : loans.length === 0 ? (
              <tr>
                <td colSpan={8} className="td text-center py-12">
                  <CreditCard className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  <p style={{ color: 'var(--text-muted)' }}>No loans found</p>
                </td>
              </tr>
            ) : loans.map((loan, idx) => {
              const key = loan.id || `loan-${idx}`;
              return (
                <tr key={key} className="table-row">
                  <td className="td">
                    <div className="font-medium text-sm" style={{ color: 'var(--text-primary)' }}>{loan.farmerName}</div>
                    <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{loan.farmName}</div>
                  </td>
                  <td className="td text-xs max-w-32 truncate">{loan.purpose}</td>
                  <td className="td font-medium" style={{ color: 'var(--text-primary)' }}>
                    {formatCurrency(loan.principalAmount)}
                  </td>
                  <td className="td font-mono text-xs">{loan.interestRate}%</td>
                  <td className="td">{statusBadge(loan.status)}</td>
                  <td className="td text-xs">{loan.dueDate ? formatDate(loan.dueDate) : '—'}</td>
                  <td className="td text-xs">{loan.createdAt ? formatDate(loan.createdAt) : '—'}</td>
                  <td className="td">
                    {(loan.status === 'Pending' || loan.status === 'UnderReview') && (
                      <div className="flex items-center gap-1">
                        <button onClick={() => handleApprove(loan.id, true)}
                          disabled={approving === loan.id}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs
                                     bg-forest-900/50 text-forest-400 border border-forest-700/40
                                     hover:bg-forest-800/50 transition-colors disabled:opacity-50">
                          <CheckCircle className="w-3 h-3" /> Approve
                        </button>
                        <button onClick={() => handleApprove(loan.id, false)}
                          disabled={approving === loan.id}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs
                                     bg-red-950/50 text-red-400 border border-red-800/40
                                     hover:bg-red-900/50 transition-colors disabled:opacity-50">
                          <XCircle className="w-3 h-3" /> Reject
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {total > pageSize && (
          <div className="flex items-center justify-between px-5 py-3 border-t" style={{ borderColor: 'var(--border)' }}>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}
            </span>
            <div className="flex gap-2">
              <button className="btn-secondary py-1 px-3 text-xs"
                onClick={() => setPage(p => p - 1)} disabled={page === 1}>Previous</button>
              <button className="btn-secondary py-1 px-3 text-xs"
                onClick={() => setPage(p => p + 1)} disabled={page * pageSize >= total}>Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
