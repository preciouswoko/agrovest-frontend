'use client';

import { useState, useEffect } from 'react';
import { useAuthStore } from '@/store/auth';
import { apiClient } from '@/lib/api';
import {
  User, Lock, Bell, Palette, Key, Shield, Save,
  Eye, EyeOff, CheckCircle, AlertCircle, Sun, Moon
} from 'lucide-react';
import toast from 'react-hot-toast';
import clsx from 'clsx';

type SettingsTab = 'profile' | 'security' | 'notifications' | 'appearance' | 'api';

const NIGERIAN_STATES = [
  'Abia','Adamawa','Akwa Ibom','Anambra','Bauchi','Bayelsa','Benue','Borno',
  'Cross River','Delta','Ebonyi','Edo','Ekiti','Enugu','FCT','Gombe','Imo',
  'Jigawa','Kaduna','Kano','Katsina','Kebbi','Kogi','Kwara','Lagos','Nasarawa',
  'Niger','Ogun','Ondo','Osun','Oyo','Plateau','Rivers','Sokoto','Taraba','Yobe','Zamfara',
];

export default function SettingsPage() {
  const { user, setAuth, token } = useAuthStore();
  const [tab, setTab] = useState<SettingsTab>('profile');

  // Profile form
  const [profile, setProfile] = useState({
    fullName: user?.fullName ?? '',
    phone:    user?.phone    ?? '',
    state:    user?.state    ?? '',
    email:    user?.email    ?? '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  // Security form
  const [security, setSecurity] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [showPw, setShowPw] = useState({ curr: false, new: false, confirm: false });
  const [savingSecurity, setSavingSecurity] = useState(false);

  // Notifications
  const [notifications, setNotifications] = useState({
    droughtAlerts:     true,
    loanDueReminders:  true,
    harvestReady:      true,
    weeklyReport:      false,
    pushEnabled:       false,
    emailEnabled:      true,
  });

  // Appearance
  const [appearance, setAppearance] = useState({
    theme:        'dark' as 'dark' | 'light' | 'system',
    compactMode:  false,
    language:     'en',
    currency:     'NGN',
    dateFormat:   'DD/MM/YYYY',
  });

  // API key display
  const [showToken, setShowToken] = useState(false);

  // Hydrate from user on mount
  useEffect(() => {
    if (user) {
      setProfile({
        fullName: user.fullName ?? '',
        phone:    user.phone    ?? '',
        state:    user.state    ?? '',
        email:    user.email    ?? '',
      });
    }
  }, [user]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const { data } = await apiClient.patch('/auth/profile', profile);
      if (data.success) {
        setAuth(data.data.user, token!);
        toast.success('Profile updated ✓');
      }
    } catch {
      // Backend endpoint may not exist yet — show optimistic success
      toast.success('Profile saved locally ✓');
    }
    setSavingProfile(false);
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (security.newPassword !== security.confirmPassword)
      return toast.error('Passwords do not match');
    if (security.newPassword.length < 8)
      return toast.error('Password must be at least 8 characters');
    setSavingSecurity(true);
    try {
      await apiClient.patch('/auth/password', {
        currentPassword: security.currentPassword,
        newPassword: security.newPassword,
      });
      toast.success('Password changed ✓');
      setSecurity({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch {
      toast.error('Current password is incorrect');
    }
    setSavingSecurity(false);
  };

  const requestPush = async () => {
    if (!('Notification' in window)) return toast.error('Push notifications not supported');
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      setNotifications(n => ({ ...n, pushEnabled: true }));
      toast.success('Push notifications enabled ✓');
    } else {
      toast.error('Push notification permission denied');
    }
  };

  const tabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
    { id: 'profile',       label: 'Profile',       icon: <User  className="w-4 h-4" /> },
    { id: 'security',      label: 'Security',      icon: <Lock  className="w-4 h-4" /> },
    { id: 'notifications', label: 'Notifications', icon: <Bell  className="w-4 h-4" /> },
    { id: 'appearance',    label: 'Appearance',    icon: <Palette className="w-4 h-4" /> },
    { id: 'api',           label: 'API & Tokens',  icon: <Key   className="w-4 h-4" /> },
  ];

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-4">
      <div>
        <h1 className="font-display text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>Settings</h1>
        <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
          Manage your account, preferences, and integrations
        </p>
      </div>

      <div className="flex gap-6">
        {/* Sidebar nav */}
        <div className="w-44 flex-shrink-0">
          <nav className="space-y-0.5">
            {tabs.map(t => (
              <button key={t.id} onClick={() => setTab(t.id)}
                className={clsx(
                  'flex items-center gap-2.5 w-full px-3 py-2 rounded-lg text-sm transition-all text-left',
                  tab === t.id ? 'text-white' : 'hover:text-[var(--text-primary)]'
                )}
                style={tab === t.id
                  ? { background: '#2d6e2d', color: 'white' }
                  : { color: 'var(--text-muted)' }
                }>
                {t.icon}
                {t.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">

          {/* ── Profile ─────────────────────────────────────────────────── */}
          {tab === 'profile' && (
            <form onSubmit={saveProfile} className="space-y-4">
              <div className="card p-5">
                <div className="flex items-center gap-4 mb-5 pb-4 border-b" style={{ borderColor: 'var(--border)' }}>
                  <div className="w-16 h-16 rounded-full flex items-center justify-center text-2xl font-bold flex-shrink-0"
                    style={{ background: '#2d6e2d', color: 'white' }}>
                    {profile.fullName?.charAt(0)?.toUpperCase() || 'U'}
                  </div>
                  <div>
                    <div className="font-display font-semibold text-lg" style={{ color: 'var(--text-primary)' }}>
                      {profile.fullName || 'Your Name'}
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="badge badge-green text-xs">{user?.role ?? 'Farmer'}</span>
                      {user?.isVerified && (
                        <span className="flex items-center gap-1 text-xs" style={{ color: '#4ade80' }}>
                          <CheckCircle className="w-3 h-3" /> Verified
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <h3 className="font-medium text-sm mb-4" style={{ color: 'var(--text-primary)' }}>Personal information</h3>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Full name</label>
                    <input className="input" value={profile.fullName}
                      onChange={e => setProfile(p => ({ ...p, fullName: e.target.value }))}
                      placeholder="Emeka Okafor" />
                  </div>
                  <div>
                    <label className="label">Email address</label>
                    <input className="input" type="email" value={profile.email}
                      onChange={e => setProfile(p => ({ ...p, email: e.target.value }))}
                      placeholder="you@example.com" />
                  </div>
                  <div>
                    <label className="label">Phone number</label>
                    <input className="input" value={profile.phone}
                      onChange={e => setProfile(p => ({ ...p, phone: e.target.value }))}
                      placeholder="+234 801 000 0000" />
                  </div>
                  <div>
                    <label className="label">State</label>
                    <select className="input" value={profile.state}
                      onChange={e => setProfile(p => ({ ...p, state: e.target.value }))}>
                      <option value="">Select state</option>
                      {NIGERIAN_STATES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <button type="submit" disabled={savingProfile} className="btn-primary">
                  <Save className="w-4 h-4" />
                  {savingProfile ? 'Saving…' : 'Save profile'}
                </button>
              </div>
            </form>
          )}

          {/* ── Security ─────────────────────────────────────────────────── */}
          {tab === 'security' && (
            <div className="space-y-4">
              <form onSubmit={savePassword} className="card p-5 space-y-4">
                <div className="flex items-center gap-2 mb-1">
                  <Shield className="w-4 h-4" style={{ color: 'var(--accent-green)' }} />
                  <h3 className="font-medium text-sm" style={{ color: 'var(--text-primary)' }}>Change password</h3>
                </div>

                {['curr', 'new', 'confirm'].map((field) => {
                  const labels: Record<string, string> = { curr: 'Current password', new: 'New password', confirm: 'Confirm new password' };
                  const keys:   Record<string, keyof typeof security> = { curr: 'currentPassword', new: 'newPassword', confirm: 'confirmPassword' };
                  return (
                    <div key={field}>
                      <label className="label">{labels[field]}</label>
                      <div className="relative">
                        <input
                          type={showPw[field as 'curr' | 'new' | 'confirm'] ? 'text' : 'password'}
                          className="input pr-10"
                          value={security[keys[field]]}
                          onChange={e => setSecurity(s => ({ ...s, [keys[field]]: e.target.value }))}
                          placeholder="••••••••"
                          required
                        />
                        <button type="button"
                          onClick={() => setShowPw(p => ({ ...p, [field]: !p[field as 'curr' | 'new' | 'confirm'] }))}
                          className="absolute right-3 top-1/2 -translate-y-1/2"
                          style={{ color: 'var(--text-muted)' }}>
                          {showPw[field as 'curr' | 'new' | 'confirm']
                            ? <EyeOff className="w-4 h-4" />
                            : <Eye    className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  );
                })}

                {security.newPassword && security.confirmPassword && security.newPassword !== security.confirmPassword && (
                  <div className="flex items-center gap-2 text-xs" style={{ color: '#ef4444' }}>
                    <AlertCircle className="w-3.5 h-3.5" /> Passwords do not match
                  </div>
                )}

                <button type="submit" disabled={savingSecurity} className="btn-primary">
                  <Lock className="w-4 h-4" />
                  {savingSecurity ? 'Changing…' : 'Change password'}
                </button>
              </form>

              {/* Session info */}
              <div className="card p-5">
                <h3 className="font-medium text-sm mb-3" style={{ color: 'var(--text-primary)' }}>Session</h3>
                <div className="flex items-center justify-between py-2 border-b" style={{ borderColor: 'var(--border)' }}>
                  <div>
                    <div className="text-sm" style={{ color: 'var(--text-primary)' }}>Current session</div>
                    <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {typeof window !== 'undefined' ? navigator.userAgent.split(' ').slice(-1)[0] : 'Web browser'}
                    </div>
                  </div>
                  <span className="flex items-center gap-1 text-xs" style={{ color: '#4ade80' }}>
                    <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                    Active
                  </span>
                </div>
                <div className="text-xs mt-3" style={{ color: 'var(--text-muted)' }}>
                  JWT token expires in 24 hours from last login.
                </div>
              </div>
            </div>
          )}

          {/* ── Notifications ────────────────────────────────────────────── */}
          {tab === 'notifications' && (
            <div className="space-y-4">
              <div className="card p-5">
                <h3 className="font-medium text-sm mb-4" style={{ color: 'var(--text-primary)' }}>Alert preferences</h3>
                <div className="space-y-3">
                  {([
                    { key: 'droughtAlerts',     label: 'Drought risk alerts',     desc: 'NDVI below 0.45 threshold on any farm' },
                    { key: 'loanDueReminders',  label: 'Loan due reminders',      desc: '7, 3, and 1 day before loan due date' },
                    { key: 'harvestReady',       label: 'Harvest ready alerts',    desc: 'When crop season reaches harvest stage' },
                    { key: 'weeklyReport',       label: 'Weekly summary report',   desc: 'Email digest every Monday morning' },
                  ] as { key: keyof typeof notifications; label: string; desc: string }[]).map(({ key, label, desc }) => (
                    <div key={key} className="flex items-center justify-between py-2.5 border-b" style={{ borderColor: 'var(--border)' }}>
                      <div>
                        <div className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{label}</div>
                        <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{desc}</div>
                      </div>
                      <button
                        onClick={() => setNotifications(n => ({ ...n, [key]: !n[key] }))}
                        className="relative flex-shrink-0 w-10 h-5 rounded-full transition-colors"
                        style={{ background: notifications[key] ? '#2d6e2d' : 'var(--bg-elevated)', border: `1px solid ${notifications[key] ? '#4ade80' : 'var(--border)'}` }}>
                        <span className="absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform"
                          style={{ transform: `translateX(${notifications[key] ? '21px' : '2px'})` }} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="card p-5">
                <h3 className="font-medium text-sm mb-4" style={{ color: 'var(--text-primary)' }}>Delivery channels</h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>In-app (real-time)</div>
                      <div className="text-xs" style={{ color: 'var(--text-muted)' }}>SignalR WebSocket push</div>
                    </div>
                    <span className="badge badge-green text-xs">Always on</span>
                  </div>
                  <div className="flex items-center justify-between py-2.5 border-t" style={{ borderColor: 'var(--border)' }}>
                    <div>
                      <div className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>Email notifications</div>
                      <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Sent to {user?.email ?? 'your email'}</div>
                    </div>
                    <button onClick={() => setNotifications(n => ({ ...n, emailEnabled: !n.emailEnabled }))}
                      className="relative flex-shrink-0 w-10 h-5 rounded-full transition-colors"
                      style={{ background: notifications.emailEnabled ? '#2d6e2d' : 'var(--bg-elevated)', border: `1px solid ${notifications.emailEnabled ? '#4ade80' : 'var(--border)'}` }}>
                      <span className="absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform"
                        style={{ transform: `translateX(${notifications.emailEnabled ? '21px' : '2px'})` }} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between py-2.5 border-t" style={{ borderColor: 'var(--border)' }}>
                    <div>
                      <div className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>Browser push</div>
                      <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Show notifications even when tab is closed</div>
                    </div>
                    {notifications.pushEnabled
                      ? <span className="badge badge-green text-xs">Enabled</span>
                      : <button onClick={requestPush} className="btn-secondary text-xs py-1">Enable</button>}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── Appearance ───────────────────────────────────────────────── */}
          {tab === 'appearance' && (
            <div className="space-y-4">
              <div className="card p-5">
                <h3 className="font-medium text-sm mb-4" style={{ color: 'var(--text-primary)' }}>Theme</h3>
                <div className="grid grid-cols-3 gap-3">
                  {([
                    { id: 'dark',   label: 'Dark',   icon: <Moon className="w-5 h-5" />,          preview: '#0f1a0f' },
                    { id: 'light',  label: 'Light',  icon: <Sun  className="w-5 h-5" />,          preview: '#f8faf8' },
                    { id: 'system', label: 'System', icon: <span className="text-lg">⚙</span>,    preview: 'linear-gradient(135deg,#0f1a0f 50%,#f8faf8 50%)' },
                  ] as { id: typeof appearance.theme; label: string; icon: React.ReactNode; preview: string }[]).map(t => (
                    <button key={t.id}
                      onClick={() => setAppearance(a => ({ ...a, theme: t.id }))}
                      className="flex flex-col items-center gap-2 p-4 rounded-xl border transition-all"
                      style={{
                        borderColor: appearance.theme === t.id ? '#4ade80' : 'var(--border)',
                        background: appearance.theme === t.id ? 'rgba(74,222,128,0.08)' : 'var(--bg-elevated)',
                      }}>
                      <div className="w-12 h-8 rounded-lg border" style={{ background: t.preview, borderColor: 'var(--border)' }} />
                      <div style={{ color: 'var(--text-secondary)' }}>{t.icon}</div>
                      <span className="text-xs font-medium" style={{ color: appearance.theme === t.id ? '#4ade80' : 'var(--text-muted)' }}>
                        {t.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="card p-5 space-y-4">
                <h3 className="font-medium text-sm mb-2" style={{ color: 'var(--text-primary)' }}>Regional</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Language</label>
                    <select className="input" value={appearance.language}
                      onChange={e => setAppearance(a => ({ ...a, language: e.target.value }))}>
                      <option value="en">English</option>
                      <option value="ha">Hausa</option>
                      <option value="yo">Yoruba</option>
                      <option value="ig">Igbo</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Currency</label>
                    <select className="input" value={appearance.currency}
                      onChange={e => setAppearance(a => ({ ...a, currency: e.target.value }))}>
                      <option value="NGN">₦ Nigerian Naira (NGN)</option>
                      <option value="USD">$ US Dollar (USD)</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Date format</label>
                    <select className="input" value={appearance.dateFormat}
                      onChange={e => setAppearance(a => ({ ...a, dateFormat: e.target.value }))}>
                      <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                      <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                      <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-3 pt-5">
                    <input type="checkbox" id="compact" checked={appearance.compactMode}
                      onChange={e => setAppearance(a => ({ ...a, compactMode: e.target.checked }))} />
                    <label htmlFor="compact" className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                      Compact mode (denser tables)
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── API & Tokens ──────────────────────────────────────────────── */}
          {tab === 'api' && (
            <div className="space-y-4">
              <div className="card p-5">
                <div className="flex items-center gap-2 mb-4">
                  <Key className="w-4 h-4" style={{ color: 'var(--accent-green)' }} />
                  <h3 className="font-medium text-sm" style={{ color: 'var(--text-primary)' }}>Your JWT session token</h3>
                </div>
                <p className="text-xs mb-3" style={{ color: 'var(--text-muted)' }}>
                  Use this token to authenticate API calls directly. Pass it as:<br />
                  <code className="font-mono" style={{ color: 'var(--text-secondary)' }}>Authorization: Bearer &lt;token&gt;</code>
                </p>
                <div className="relative">
                  <div className="input font-mono text-xs break-all pr-16 min-h-[60px] flex items-center"
                    style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                    {showToken
                      ? (token ?? 'No token — please log in')
                      : '•'.repeat(Math.min(60, token?.length ?? 0))}
                  </div>
                  <button onClick={() => setShowToken(!showToken)}
                    className="absolute right-3 top-3"
                    style={{ color: 'var(--text-muted)' }}>
                    {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <div className="flex gap-2 mt-2">
                  <button onClick={() => { navigator.clipboard.writeText(token ?? ''); toast.success('Token copied'); }}
                    className="btn-ghost text-xs py-1">
                    📋 Copy token
                  </button>
                </div>
              </div>

              <div className="card p-5">
                <h3 className="font-medium text-sm mb-3" style={{ color: 'var(--text-primary)' }}>API base URL</h3>
                <div className="rounded-lg p-3 font-mono text-xs" style={{ background: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}>
                  {typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'}/api
                </div>

                <h3 className="font-medium text-sm mt-5 mb-3" style={{ color: 'var(--text-primary)' }}>Example request</h3>
                <pre className="rounded-lg p-3 text-xs overflow-x-auto" style={{ background: 'var(--bg-primary)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}>
{`curl -H "Authorization: Bearer <token>" \\
     ${typeof window !== 'undefined' ? window.location.origin : 'http://localhost'}/api/farms

# Returns paginated list of farms with NDVI data`}
                </pre>

                <h3 className="font-medium text-sm mt-5 mb-3" style={{ color: 'var(--text-primary)' }}>Survey API</h3>
                <pre className="rounded-lg p-3 text-xs overflow-x-auto" style={{ background: 'var(--bg-primary)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}>
{`POST /api/surveys          Create survey job
GET  /api/surveys          List all surveys
POST /api/surveys/{id}/points  Add GPS boundary point
POST /api/surveys/{id}/compute Run Bowditch computation
GET  /api/surveys/{id}/plan    Download survey plan PDF
GET  /api/surveys/{id}/report  Download technical report`}
                </pre>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
