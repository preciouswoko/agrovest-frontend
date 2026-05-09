'use client';

import { useEffect, useState, useCallback } from 'react';
import { apiClient } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import {
  Users, Plus, Search, RefreshCw, Shield,
  CheckCircle, XCircle, Eye, EyeOff, X, Loader2, Mail
} from 'lucide-react';
import toast from 'react-hot-toast';
import clsx from 'clsx';

const ROLES = ['All', 'Farmer', 'FieldAgent', 'Investor', 'Admin', 'SuperAdmin'];
const NIGERIAN_STATES = [
  'Abia','Adamawa','Akwa Ibom','Anambra','Bauchi','Bayelsa','Benue','Borno',
  'Cross River','Delta','Ebonyi','Edo','Ekiti','Enugu','FCT','Gombe','Imo',
  'Jigawa','Kaduna','Kano','Katsina','Kebbi','Kogi','Kwara','Lagos','Nasarawa',
  'Niger','Ogun','Ondo','Osun','Oyo','Plateau','Rivers','Sokoto','Taraba','Yobe','Zamfara',
];

interface UserDto {
  id: string; email: string; fullName: string; role: string;
  phone?: string; state?: string; lga?: string; createdAt: string;
  isActive?: boolean; snowflakeId?: number;
}

function normUser(r: Record<string, unknown>, i: number): UserDto {
  return {
    id:         String(r.id         ?? `user-${i}`),
    email:      String(r.email      ?? ''),
    fullName:   String(r.fullName   ?? r.full_name ?? '—'),
    role:       String(r.role       ?? 'Farmer'),
    phone:      String(r.phone      ?? ''),
    state:      String(r.state      ?? ''),
    lga:        String(r.lga        ?? ''),
    createdAt:  String(r.createdAt  ?? r.created_at ?? ''),
    isActive:   Boolean(r.isActive  ?? r.is_active ?? true),
  };
}

function roleBadge(role: string) {
  const colors: Record<string, string> = {
    superadmin:  'badge-red', admin:      'badge-red',
    fieldagent:  'badge-blue', investor:  'badge-yellow',
    farmer:      'badge-green',
  };
  return <span className={`badge ${colors[role.toLowerCase()] ?? 'badge-gray'} text-xs`}>{role}</span>;
}

interface CreateModalProps { onClose: () => void; onSuccess: () => void }

function CreateUserModal({ onClose, onSuccess }: CreateModalProps) {
  const [form, setForm] = useState({
    fullName: '', email: '', phone: '', password: '', role: 'Farmer',
    state: '', lga: '', inviteCode: '',
  });
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const needsInvite = ['Admin', 'FieldAgent'].includes(form.role);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password.length < 8) return toast.error('Password must be at least 8 characters');
    setLoading(true);
    try {
      const { data } = await apiClient.post('/auth/register', {
        fullName:   form.fullName,
        email:      form.email,
        phone:      form.phone   || null,
        password:   form.password,
        role:       form.role,
        state:      form.state   || null,
        lga:        form.lga     || null,
        inviteCode: form.inviteCode || null,
      });
      if (data.success) {
        toast.success(`${form.role} account created for ${form.fullName}`);
        onSuccess();
      } else {
        toast.error(data.message ?? 'Failed to create user');
      }
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Error creating user');
    }
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.6)' }}>
      <div className="card w-full max-w-md max-h-[90vh] overflow-y-auto"
        style={{ background: 'var(--bg-card)' }}>
        <div className="flex items-center justify-between p-5 border-b" style={{ borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-2">
            <Plus className="w-4 h-4" style={{ color: 'var(--accent-green)' }} />
            <h3 className="font-display font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>
              Create new user
            </h3>
          </div>
          <button onClick={onClose} style={{ color: 'var(--text-muted)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={submit} className="p-5 space-y-4">
          <div>
            <label className="label">Full name *</label>
            <input className="input" value={form.fullName} onChange={e => set('fullName', e.target.value)} required autoFocus />
          </div>

          <div>
            <label className="label">Email address *</label>
            <input className="input" type="email" value={form.email} onChange={e => set('email', e.target.value)} required />
          </div>

          <div>
            <label className="label">Phone number</label>
            <input className="input" value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="+234 801 234 5678" />
          </div>

          <div>
            <label className="label">Password *</label>
            <div className="relative">
              <input type={showPw ? 'text' : 'password'} className="input pr-10"
                value={form.password} onChange={e => set('password', e.target.value)}
                placeholder="Minimum 8 characters" required />
              <button type="button" onClick={() => setShowPw(!showPw)}
                className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }}>
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="label">Role *</label>
            <select className="input" value={form.role} onChange={e => set('role', e.target.value)}>
              <option value="Farmer">🌾 Farmer</option>
              <option value="FieldAgent">🧑‍🌾 Field Agent</option>
              <option value="Investor">💼 Investor</option>
              <option value="Admin">⚙️ Admin</option>
            </select>
          </div>

          {needsInvite && (
            <div>
              <label className="label">Invite code *</label>
              <input className="input font-mono" value={form.inviteCode}
                onChange={e => set('inviteCode', e.target.value.toUpperCase())}
                placeholder={form.role === 'Admin' ? 'AGROVEST-ADMIN-2025' : 'AGROVEST-AGENT-2025'}
                required />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">State</label>
              <select className="input" value={form.state} onChange={e => set('state', e.target.value)}>
                <option value="">Select state</option>
                {NIGERIAN_STATES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="label">LGA</label>
              <input className="input" value={form.lga} onChange={e => set('lga', e.target.value)} placeholder="Local govt area" />
            </div>
          </div>

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="btn-secondary flex-1 justify-center">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1 justify-center">
              {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Creating…</> : 'Create user'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ResetPwModalProps { user: UserDto; onClose: () => void }
function ResetPwModal({ user, onClose }: ResetPwModalProps) {
  const [pw, setPw] = useState('');
  const [loading, setLoading] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 8) return toast.error('Password must be at least 8 characters');
    setLoading(true);
    try {
      await apiClient.post(`/auth/users/${user.id}/reset-password`, pw, {
        headers: { 'Content-Type': 'application/json' }
      });
      toast.success(`Password reset for ${user.fullName}`);
      onClose();
    } catch { toast.error('Failed to reset password'); }
    setLoading(false);
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)' }}>
      <div className="card w-full max-w-sm" style={{ background: 'var(--bg-card)' }}>
        <div className="flex items-center justify-between p-5 border-b" style={{ borderColor: 'var(--border)' }}>
          <h3 className="font-display font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Reset password — {user.fullName}</h3>
          <button onClick={onClose} style={{ color: 'var(--text-muted)' }}><X className="w-4 h-4" /></button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-4">
          <div>
            <label className="label">New password *</label>
            <input className="input" type="password" value={pw} onChange={e => setPw(e.target.value)} placeholder="Minimum 8 characters" required autoFocus />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="btn-secondary flex-1 justify-center">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1 justify-center">
              {loading ? 'Resetting…' : 'Reset password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function UsersPage() {
  const { user: me } = useAuthStore();
  const [users,       setUsers]       = useState<UserDto[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [search,      setSearch]      = useState('');
  const [roleFilter,  setRoleFilter]  = useState('All');
  const [showCreate,  setShowCreate]  = useState(false);
  const [showInvite,  setShowInvite]  = useState(false);
  const [resetTarget, setResetTarget] = useState<UserDto | null>(null);
  const [toggling,    setToggling]    = useState<string | null>(null);

  const isAdmin = me?.role?.toLowerCase() === 'admin' || me?.role?.toLowerCase() === 'superadmin';

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await apiClient.get('/auth/users', {
        params: {
          role:     roleFilter !== 'All' ? roleFilter : undefined,
          search:   search || undefined,
          pageSize: 100,
        }
      });
      if (data.success) {
        const raw = data.data as unknown as Record<string, unknown>[];
        setUsers(raw.map((r, i) => normUser(r, i))
          .filter((u, i, arr) => arr.findIndex(x => x.id === u.id) === i));
      }
    } catch { toast.error('Failed to load users'); }
    setLoading(false);
  }, [roleFilter, search]);

  useEffect(() => { load(); }, [load]);

  const toggleActive = async (u: UserDto) => {
    setToggling(u.id);
    try {
      await apiClient.patch(`/auth/users/${u.id}/active`, !u.isActive, {
        headers: { 'Content-Type': 'application/json' }
      });
      toast.success(u.isActive ? `${u.fullName} deactivated` : `${u.fullName} activated`);
      load();
    } catch { toast.error('Failed to update user'); }
    setToggling(null);
  };

  if (!isAdmin) {
    return (
      <div className="p-6 text-center">
        <Shield className="w-10 h-10 mx-auto mb-3 opacity-20" />
        <p className="font-medium" style={{ color: 'var(--text-primary)' }}>Admin access required</p>
        <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>Only Admins can manage users.</p>
      </div>
    );
  }

  const counts = ROLES.slice(1).reduce<Record<string, number>>((acc, r) => {
    acc[r] = users.filter(u => u.role.toLowerCase() === r.toLowerCase()).length;
    return acc;
  }, {});

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>
            User management
          </h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {users.length} users · {users.filter(u => u.isActive !== false).length} active
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="btn-ghost"><RefreshCw className="w-4 h-4" /></button>
          <button onClick={() => setShowInvite(true)} className="btn-secondary">
            <Mail className="w-4 h-4" /> Invite by email
          </button>
          <button onClick={() => setShowCreate(true)} className="btn-primary">
            <Plus className="w-4 h-4" /> New user
          </button>
        </div>
      </div>

      {/* Role stats cards */}
      <div className="grid grid-cols-5 gap-3">
        {ROLES.slice(1).map(r => (
          <button key={r} onClick={() => setRoleFilter(roleFilter === r ? 'All' : r)}
            className="card p-3 text-center transition-all"
            style={{ borderColor: roleFilter === r ? 'var(--accent-green)' : 'var(--border)', opacity: roleFilter !== 'All' && roleFilter !== r ? 0.5 : 1 }}>
            <div className="font-display text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>
              {counts[r] ?? 0}
            </div>
            <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{r}s</div>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--text-muted)' }} />
          <input className="input pl-9" placeholder="Search by name, email or phone…"
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="input w-auto" value={roleFilter} onChange={e => setRoleFilter(e.target.value)}>
          {ROLES.map(r => <option key={r} value={r}>{r === 'All' ? 'All roles' : r}</option>)}
        </select>
      </div>

      {/* Users table */}
      <div className="card overflow-hidden">
        <table className="w-full">
          <thead style={{ background: 'var(--bg-elevated)', borderBottom: '1px solid var(--border)' }}>
            <tr>
              {['User', 'Email', 'Phone', 'Role', 'State', 'Joined', 'Status', 'Actions'].map(h =>
                <th key={h} className="th">{h}</th>
              )}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array(8).fill(0).map((_, i) => (
                <tr key={`sk-${i}`} className="table-row">
                  {Array(8).fill(0).map((_, j) => (
                    <td key={`sk-${i}-${j}`} className="td"><div className="skeleton h-4 w-20 rounded" /></td>
                  ))}
                </tr>
              ))
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={8} className="td text-center py-12">
                  <Users className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  <p style={{ color: 'var(--text-muted)' }}>No users found</p>
                </td>
              </tr>
            ) : users.map((u, idx) => {
              const key = u.id || `user-row-${idx}`;
              const isInactive = u.isActive === false;
              return (
                <tr key={key} className={clsx('table-row', isInactive && 'opacity-50')}>
                  <td className="td">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                        style={{ background: '#2d6e2d', color: 'white' }}>
                        {u.fullName.charAt(0).toUpperCase()}
                      </div>
                      <span className="font-medium text-sm" style={{ color: 'var(--text-primary)' }}>
                        {u.fullName}
                      </span>
                    </div>
                  </td>
                  <td className="td text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>{u.email}</td>
                  <td className="td text-xs" style={{ color: 'var(--text-muted)' }}>{u.phone || '—'}</td>
                  <td className="td">{roleBadge(u.role)}</td>
                  <td className="td text-xs" style={{ color: 'var(--text-muted)' }}>{u.state || '—'}</td>
                  <td className="td text-xs" style={{ color: 'var(--text-muted)' }}>
                    {u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-GB') : '—'}
                  </td>
                  <td className="td">
                    {isInactive
                      ? <span className="badge badge-red text-xs">Inactive</span>
                      : <span className="flex items-center gap-1 text-xs" style={{ color: '#4ade80' }}>
                          <span className="w-1.5 h-1.5 rounded-full bg-green-400" />Active
                        </span>}
                  </td>
                  <td className="td">
                    <div className="flex items-center gap-1">
                      {/* Toggle active */}
                      <button
                        onClick={() => toggleActive(u)}
                        disabled={toggling === u.id || u.id === me?.id}
                        title={isInactive ? 'Activate' : 'Deactivate'}
                        className="p-1.5 rounded hover:bg-[var(--bg-elevated)] disabled:opacity-30 transition-colors">
                        {toggling === u.id
                          ? <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--text-muted)' }} />
                          : isInactive
                          ? <CheckCircle className="w-4 h-4 text-green-400" />
                          : <XCircle className="w-4 h-4 text-red-400" />}
                      </button>
                      {/* Reset password */}
                      <button onClick={() => setResetTarget(u)}
                        title="Reset password"
                        className="p-1.5 rounded hover:bg-[var(--bg-elevated)] transition-colors"
                        style={{ color: 'var(--text-muted)' }}>
                        <Shield className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Invite modal */}
      {showInvite && (
        <InviteUserModal onClose={() => setShowInvite(false)} onSuccess={() => { setShowInvite(false); load(); }} />
      )}

      {/* Create modal */}
      {showCreate && (
        <CreateUserModal onClose={() => setShowCreate(false)} onSuccess={() => { setShowCreate(false); load(); }} />
      )}

      {/* Reset password modal */}
      {resetTarget && (
        <ResetPwModal user={resetTarget} onClose={() => setResetTarget(null)} />
      )}
    </div>
  );
}

// ── Invite by Email modal (append at end, imported in UsersPage) ─────────────
// Note: In production, import this as a separate component. For now it is
// exported from the same file and rendered via the InviteButton in UsersPage.
export function InviteUserModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [form, setForm] = useState({ toEmail: '', role: 'Farmer', personalMessage: '' });
  const [loading, setLoading] = useState(false);
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.toEmail.includes('@')) return toast.error('Enter a valid email address');
    setLoading(true);
    try {
      const { data } = await apiClient.post('/auth/send-invite', {
        toEmail: form.toEmail,
        role: form.role,
        personalMessage: form.personalMessage || null,
      });
      if (data.success) {
        toast.success(`Invitation sent to ${form.toEmail}`);
        onSuccess();
      } else {
        toast.error(data.message ?? 'Failed to send invitation');
      }
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Error sending invite');
    }
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)' }}>
      <div className="card w-full max-w-md" style={{ background: 'var(--bg-card)' }}>
        <div className="flex items-center justify-between p-5 border-b" style={{ borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4" style={{ color: 'var(--accent-green)' }} />
            <h3 className="font-display font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Invite user by email</h3>
          </div>
          <button onClick={onClose} style={{ color: 'var(--text-muted)' }}><X className="w-4 h-4" /></button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-4">
          <div className="rounded-lg p-3 text-xs" style={{ background: 'rgba(74,222,128,0.06)', border: '1px solid rgba(74,222,128,0.2)', color: 'var(--text-muted)' }}>
            An email with a personalised registration link will be sent. The link expires in 48 hours and pre-sets the invitee's role — no invite code needed.
          </div>
          <div>
            <label className="label">Their email address *</label>
            <input className="input" type="email" value={form.toEmail} onChange={e => set('toEmail', e.target.value)} placeholder="colleague@example.com" required autoFocus />
          </div>
          <div>
            <label className="label">Role to assign *</label>
            <select className="input" value={form.role} onChange={e => set('role', e.target.value)}>
              <option value="Farmer">🌾 Farmer</option>
              <option value="FieldAgent">🧑‍🌾 Field Agent</option>
              <option value="Investor">💼 Investor</option>
              <option value="Admin">⚙️ Admin</option>
            </select>
          </div>
          <div>
            <label className="label">Personal message (optional)</label>
            <textarea className="input min-h-[72px] resize-none" value={form.personalMessage}
              onChange={e => set('personalMessage', e.target.value)}
              placeholder="Hi! I'm inviting you to join our farm management platform…" />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="btn-secondary flex-1 justify-center">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1 justify-center">
              {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Sending…</> : '📨 Send invitation'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
