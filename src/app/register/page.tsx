'use client';

import { useState, FormEvent, useEffect, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { apiClient } from '@/lib/api';
import { Leaf, Eye, EyeOff, Loader2, CheckCircle, AlertCircle, Mail, Phone, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';

const ROLES = [
  { id:'Farmer',     label:'Farmer',        desc:'Farm data, loans, marketplace',        emoji:'🌾', invite:false },
  { id:'FieldAgent', label:'Field Agent',   desc:'Manage farmers, conduct surveys',       emoji:'🧑‍🌾', invite:false },
  { id:'Investor',   label:'Investor',      desc:'Portfolio analytics, loan funding',     emoji:'💼', invite:false },
  { id:'Admin',      label:'Administrator', desc:'Full platform access, user management', emoji:'⚙️',  invite:true, placeholder:'AGROVEST-ADMIN-2025' },
];

const NG_STATES = [
  'Abia','Adamawa','Akwa Ibom','Anambra','Bauchi','Bayelsa','Benue','Borno',
  'Cross River','Delta','Ebonyi','Edo','Ekiti','Enugu','FCT','Gombe','Imo',
  'Jigawa','Kaduna','Kano','Katsina','Kebbi','Kogi','Kwara','Lagos','Nasarawa',
  'Niger','Ogun','Ondo','Osun','Oyo','Plateau','Rivers','Sokoto','Taraba','Yobe','Zamfara',
];

function PwStrength({ pw }: { pw: string }) {
  const checks = [
    { t:'8+ chars', ok: pw.length >= 8 },
    { t:'Uppercase', ok: /[A-Z]/.test(pw) },
    { t:'Number', ok: /\d/.test(pw) },
    { t:'Symbol', ok: /[!@#$%^&*]/.test(pw) },
  ];
  const s = checks.filter(c => c.ok).length;
  const cols = ['#ef4444','#f97316','#eab308','#4ade80'];
  if (!pw) return null;
  return (
    <div className="mt-2 space-y-1">
      <div className="flex gap-1">
        {[0,1,2,3].map(i => <div key={i} className="h-1 flex-1 rounded-full" style={{ background: i < s ? cols[s-1] : 'var(--bg-elevated)' }} />)}
      </div>
      <div className="flex gap-2 flex-wrap">
        {checks.map(c => <span key={c.t} className="text-xs" style={{ color: c.ok ? '#4ade80' : 'var(--text-muted)' }}>{c.ok ? '✓' : '·'} {c.t}</span>)}
      </div>
    </div>
  );
}

export default function RegisterPage() {
  const router      = useRouter();
  const params      = useSearchParams();
  const inviteToken = params.get('invite');

  // Steps: 1=account, 2=role+location, 3=verify
  const [step,     setStep]     = useState<1|2|3>(1);
  const [loading,  setLoading]  = useState(false);
  const [showPw,   setShowPw]   = useState(false);
  const [role,     setRole]     = useState('Farmer');

  // Verification channel choice
  const [verifyChannel, setVerifyChannel] = useState<'email'|'sms'>('email');
  const [otp,          setOtp]          = useState('');
  const [otpSending,   setOtpSending]   = useState(false);
  const [countdown,    setCountdown]    = useState(0);

  const [inviteInfo, setInviteInfo] = useState<{email:string;role:string;inviterName:string}|null>(null);

  const [form, setForm] = useState({
    fullName:'', email:'', phone:'', password:'', confirmPw:'',
    state:'', lga:'', inviteCode:'',
  });
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  // Load invite info from URL token
  useEffect(() => {
    if (!inviteToken) return;
    apiClient.get(`/auth/invite-info?token=${inviteToken}`).then(({ data }) => {
      if (data.success) {
        setInviteInfo(data.data);
        setForm(f => ({ ...f, email: data.data.email }));
        setRole(data.data.role);
      } else {
        toast.error('This invitation link is invalid or has expired.');
      }
    }).catch(() => toast.error('Could not load invitation details.'));
  }, [inviteToken]);

  // Countdown for OTP resend button
  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  const sendOtp = useCallback(async (channel: 'email' | 'sms') => {
    if (channel === 'email' && !form.email)  return toast.error('Enter your email first');
    if (channel === 'sms'   && !form.phone)  return toast.error('Enter your phone number first');
    setOtpSending(true);
    try {
      if (channel === 'email') {
        const { data } = await apiClient.post('/auth/send-otp', { email: form.email, purpose: 'EmailVerification' });
        if (data.success) { toast.success(`Code sent to ${form.email}`); setCountdown(60); }
        else toast.error(data.message ?? 'Failed to send OTP');
      } else {
        const { data } = await apiClient.post('/auth/send-sms-otp', { phone: form.phone, purpose: 'EmailVerification' });
        if (data.success) { toast.success(`SMS code sent to ${form.phone}`); setCountdown(60); }
        else toast.error(data.message ?? 'Failed to send SMS');
      }
    } catch { toast.error('Failed to send verification code'); }
    setOtpSending(false);
  }, [form.email, form.phone]);

  const handleStep1 = (e: FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) return toast.error('Full name is required');
    if (!form.email.includes('@')) return toast.error('Enter a valid email');
    if (form.password.length < 8) return toast.error('Password must be at least 8 characters');
    if (form.password !== form.confirmPw) return toast.error('Passwords do not match');
    setStep(2);
  };

  const handleStep2 = async (e: FormEvent) => {
    e.preventDefault();
    const roleInfo = ROLES.find(r => r.id === role)!;
    if (roleInfo.invite && !inviteToken && !form.inviteCode.trim())
      return toast.error('Invite code is required for Administrator registration');
    setVerifyChannel('email'); // default to email, user can switch on step 3
    await sendOtp('email');
    setStep(3);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (otp.length !== 6) return toast.error('Enter the 6-digit verification code');
    setLoading(true);
    try {
      if (inviteToken) {
        // Accept invite flow — no OTP needed (invite link is the verification)
        const { data } = await apiClient.post('/auth/accept-invite', {
          inviteToken, fullName: form.fullName, phone: form.phone,
          password: form.password, state: form.state || null, lga: form.lga || null,
        });
        if (data.success) { toast.success('Account created! You can now log in.'); router.push('/login'); }
        else toast.error(data.message ?? 'Registration failed');
      } else {
        // Verify OTP (email or SMS)
        const verifyEndpoint = verifyChannel === 'sms' ? '/auth/verify-sms-otp' : '/auth/verify-otp';
        const verifyPayload  = verifyChannel === 'sms'
          ? { phone: form.phone, code: otp, purpose: 'EmailVerification' }
          : { email: form.email, code: otp, purpose: 'EmailVerification' };
        const verifyRes = await apiClient.post(verifyEndpoint, verifyPayload);
        if (!verifyRes.data.success) return toast.error(verifyRes.data.message ?? 'Invalid code') ;

        // Register
        const { data } = await apiClient.post('/auth/register', {
          fullName: form.fullName, email: form.email, phone: form.phone,
          password: form.password, role,
          state: form.state || null, lga: form.lga || null,
          inviteCode: form.inviteCode || null,
        });
        if (data.success) { toast.success('Account created! You can now log in.'); router.push('/login'); }
        else toast.error(data.message ?? 'Registration failed');
      }
    } catch (err: unknown) {
      toast.error((err as {response?:{data?:{message?:string}}})?.response?.data?.message ?? 'Registration failed');
    }
    setLoading(false);
  };

  const roleInfo = ROLES.find(r => r.id === role)!;
  const canUseSms = !!form.phone;

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8" style={{ background: 'var(--bg-primary)' }}>
      <div className="absolute inset-0 opacity-5 pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle at 25% 40%, #3d8a3d 0%, transparent 50%), radial-gradient(circle at 75% 70%, #d97706 0%, transparent 40%)' }} />

      <div className="relative z-10 w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl mb-3" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
            <Leaf className="w-6 h-6" style={{ color: 'var(--accent-green)' }} />
          </div>
          <h1 className="font-display text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>
            {inviteInfo ? `Join as ${inviteInfo.role}` : 'Create account'}
          </h1>
          {inviteInfo && (
            <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
              Invited by <strong style={{ color: 'var(--text-secondary)' }}>{inviteInfo.inviterName}</strong>
            </p>
          )}
        </div>

        {/* Step indicators */}
        <div className="flex items-center gap-2 mb-5 px-1">
          {[{s:1,label:'Account'},{s:2,label:inviteToken?'Details':'Role & location'},{s:3,label:'Verify'}].map(({s,label},i) => (
            <div key={s} className="flex items-center gap-2 flex-1">
              <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium flex-shrink-0"
                style={{ background: step >= s ? '#2d6e2d' : 'var(--bg-elevated)', color: step >= s ? 'white' : 'var(--text-muted)', border: `1px solid ${step >= s ? '#4ade80' : 'var(--border)'}` }}>
                {step > s ? '✓' : s}
              </div>
              <span className="text-xs" style={{ color: step >= s ? 'var(--text-secondary)' : 'var(--text-muted)' }}>{label}</span>
              {i < 2 && <div className="flex-1 h-px" style={{ background: step > s ? '#2d6e2d' : 'var(--border)' }} />}
            </div>
          ))}
        </div>

        <div className="card p-6">

          {/* ── Step 1: Account details ─────────────── */}
          {step === 1 && (
            <form onSubmit={handleStep1} className="space-y-4">
              <div>
                <label className="label">Full name *</label>
                <input className="input" value={form.fullName} onChange={e => set('fullName', e.target.value)} placeholder="Emeka Okafor" required autoFocus />
              </div>
              <div>
                <label className="label">Email address *</label>
                <input className="input" type="email" value={form.email}
                  onChange={e => set('email', e.target.value)}
                  placeholder="emeka@example.com" required readOnly={!!inviteInfo} />
              </div>
              <div>
                <label className="label">Phone number</label>
                <input className="input" type="tel" value={form.phone}
                  onChange={e => set('phone', e.target.value)}
                  placeholder="08012345678 or +2348012345678" />
                <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                  Adding your phone lets you verify via SMS instead of email
                </p>
              </div>
              <div>
                <label className="label">Password *</label>
                <div className="relative">
                  <input type={showPw ? 'text' : 'password'} className="input pr-10" value={form.password} onChange={e => set('password', e.target.value)} placeholder="Minimum 8 characters" required />
                  <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }}>
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <PwStrength pw={form.password} />
              </div>
              <div>
                <label className="label">Confirm password *</label>
                <div className="relative">
                  <input type={showPw ? 'text' : 'password'} className="input pr-10" value={form.confirmPw} onChange={e => set('confirmPw', e.target.value)} placeholder="Repeat your password" required />
                  {form.confirmPw && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      {form.password === form.confirmPw ? <CheckCircle className="w-4 h-4 text-green-400" /> : <AlertCircle className="w-4 h-4 text-red-400" />}
                    </div>
                  )}
                </div>
              </div>
              <button type="submit" className="btn-primary w-full justify-center py-2.5 mt-2">Continue →</button>
            </form>
          )}

          {/* ── Step 2: Role & location ─────────────── */}
          {step === 2 && (
            <form onSubmit={handleStep2} className="space-y-4">
              {!inviteToken && (
                <div>
                  <label className="label">I am registering as a *</label>
                  <div className="space-y-2 mt-1">
                    {ROLES.map(r => (
                      <button key={r.id} type="button" onClick={() => setRole(r.id)}
                        className="w-full flex items-start gap-3 p-3 rounded-lg border text-left transition-all"
                        style={{ borderColor: role === r.id ? '#4ade80' : 'var(--border)', background: role === r.id ? 'rgba(74,222,128,0.06)' : 'var(--bg-elevated)' }}>
                        <span className="text-xl flex-shrink-0">{r.emoji}</span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{r.label}</span>
                            {r.invite && <span className="badge badge-yellow text-xs">Invite code required</span>}
                          </div>
                          <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{r.desc}</div>
                        </div>
                        {role === r.id && <CheckCircle className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: '#4ade80' }} />}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {inviteToken && (
                <div className="rounded-lg p-3 text-sm" style={{ background: 'rgba(74,222,128,0.06)', border: '1px solid rgba(74,222,128,0.3)' }}>
                  <div className="font-medium" style={{ color: '#4ade80' }}>{roleInfo.emoji} {roleInfo.label}</div>
                  <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>Role set by your invitation</div>
                </div>
              )}

              {roleInfo.invite && !inviteToken && (
                <div>
                  <label className="label">Administrator invite code *</label>
                  <input className="input font-mono" value={form.inviteCode}
                    onChange={e => set('inviteCode', e.target.value.toUpperCase())}
                    placeholder="AGROVEST-ADMIN-2025" required />
                  <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>Contact your system administrator for this code.</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">State</label>
                  <select className="input" value={form.state} onChange={e => set('state', e.target.value)}>
                    <option value="">Select state</option>
                    {NG_STATES.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">LGA</label>
                  <input className="input" value={form.lga} onChange={e => set('lga', e.target.value)} placeholder="Local govt area" />
                </div>
              </div>

              <div className="flex gap-3">
                <button type="button" onClick={() => setStep(1)} className="btn-secondary px-4">← Back</button>
                <button type="submit" disabled={otpSending} className="btn-primary flex-1 justify-center py-2.5">
                  {otpSending ? <><Loader2 className="w-4 h-4 animate-spin" /> Sending code…</> : 'Send verification code →'}
                </button>
              </div>
            </form>
          )}

          {/* ── Step 3: Verify ─────────────────────────── */}
          {step === 3 && (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Channel switcher */}
              <div>
                <p className="text-xs font-medium mb-2" style={{ color: 'var(--text-muted)' }}>Verify via</p>
                <div className="flex rounded-lg overflow-hidden border" style={{ borderColor: 'var(--border)' }}>
                  <button type="button" onClick={() => { setVerifyChannel('email'); setOtp(''); sendOtp('email'); }}
                    className="flex items-center gap-2 flex-1 px-3 py-2 text-xs font-medium justify-center transition-all"
                    style={{ background: verifyChannel === 'email' ? '#2d6e2d' : 'var(--bg-elevated)', color: verifyChannel === 'email' ? 'white' : 'var(--text-muted)' }}>
                    <Mail className="w-3.5 h-3.5" /> Email
                  </button>
                  <button type="button"
                    onClick={() => { if (!canUseSms) return toast.error('Enter your phone number in step 1'); setVerifyChannel('sms'); setOtp(''); sendOtp('sms'); }}
                    className="flex items-center gap-2 flex-1 px-3 py-2 text-xs font-medium justify-center transition-all border-l"
                    style={{ background: verifyChannel === 'sms' ? '#2d6e2d' : 'var(--bg-elevated)', color: verifyChannel === 'sms' ? 'white' : canUseSms ? 'var(--text-muted)' : 'var(--text-muted)', opacity: canUseSms ? 1 : 0.5, borderColor: 'var(--border)' }}>
                    <Phone className="w-3.5 h-3.5" /> SMS {!canUseSms && '(add phone)'}
                  </button>
                </div>
              </div>

              <div className="text-center">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-3" style={{ background: 'rgba(74,222,128,0.1)', border: '1px solid rgba(74,222,128,0.3)' }}>
                  {verifyChannel === 'sms' ? <Phone className="w-7 h-7" style={{ color: '#4ade80' }} /> : <Mail className="w-7 h-7" style={{ color: '#4ade80' }} />}
                </div>
                <h3 className="font-display font-semibold text-lg" style={{ color: 'var(--text-primary)' }}>
                  {verifyChannel === 'sms' ? 'Check your phone' : 'Check your email'}
                </h3>
                <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
                  {verifyChannel === 'sms'
                    ? <>SMS sent to <strong style={{ color: 'var(--text-secondary)' }}>{form.phone}</strong></>
                    : <>Email sent to <strong style={{ color: 'var(--text-secondary)' }}>{form.email}</strong></>}
                </p>
              </div>

              <div>
                <label className="label">Enter 6-digit code</label>
                <input
                  className="input text-center text-3xl font-mono tracking-[0.5em] py-4"
                  value={otp}
                  onChange={e => setOtp(e.target.value.replace(/\D/g,'').slice(0,6))}
                  placeholder="000000"
                  maxLength={6}
                  inputMode="numeric"
                  autoFocus
                  required
                />
              </div>

              <div className="text-center text-sm" style={{ color: 'var(--text-muted)' }}>
                Didn't receive it?{' '}
                {countdown > 0
                  ? <span style={{ color: 'var(--text-secondary)' }}>Resend in {countdown}s</span>
                  : (
                    <button type="button" onClick={() => sendOtp(verifyChannel)} disabled={otpSending}
                      className="inline-flex items-center gap-1 font-medium hover:underline"
                      style={{ color: 'var(--accent-green)' }}>
                      <RefreshCw className="w-3.5 h-3.5" /> Resend code
                    </button>
                  )}
              </div>

              <button type="submit" disabled={loading || otp.length !== 6} className="btn-primary w-full justify-center py-2.5">
                {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Creating account…</> : 'Verify & create account'}
              </button>

              <button type="button" onClick={() => setStep(2)} className="btn-ghost w-full justify-center text-sm">
                ← Go back
              </button>
            </form>
          )}
        </div>

        <p className="text-center mt-4 text-sm" style={{ color: 'var(--text-muted)' }}>
          Already have an account?{' '}
          <Link href="/login" className="font-medium hover:underline" style={{ color: 'var(--accent-green)' }}>Sign in</Link>
        </p>
      </div>
    </div>
  );
}
