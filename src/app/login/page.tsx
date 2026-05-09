'use client';

import { useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { authApi } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import toast from 'react-hot-toast';
import { Leaf, Eye, EyeOff, Loader2 } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const { setAuth } = useAuthStore();
  const [email, setEmail] = useState('admin@agrovest.africa');
  const [password, setPassword] = useState('AgroVest@123');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await authApi.login(email, password);
      if (data.success) {
        setAuth(data.data.user, data.data.token);
        toast.success(`Welcome back, ${data.data.user.fullName.split(' ')[0]}!`);
        router.push('/dashboard');
      } else {
        toast.error(data.message || 'Login failed');
      }
    } catch {
      toast.error('Invalid credentials. Try admin@agrovest.africa / AgroVest@123');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden"
      style={{ background: 'var(--bg-primary)' }}>

      {/* Background pattern */}
      <div className="absolute inset-0 opacity-5"
        style={{
          backgroundImage: `radial-gradient(circle at 20% 50%, #3d8a3d 0%, transparent 50%),
                            radial-gradient(circle at 80% 20%, #d97706 0%, transparent 40%),
                            radial-gradient(circle at 60% 80%, #3d8a3d 0%, transparent 40%)`
        }} />

      <div className="relative z-10 w-full max-w-sm mx-4">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-4"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
            <Leaf className="w-7 h-7" style={{ color: 'var(--accent-green)' }} />
          </div>
          <h1 className="font-display text-3xl font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>
            AgroVest
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Africa's AgriFintech Platform
          </p>
        </div>

        {/* Card */}
        <div className="card p-6 space-y-5">
          <div>
            <h2 className="font-display text-xl font-medium mb-1" style={{ color: 'var(--text-primary)' }}>
              Sign in
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Continue to your dashboard
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Email address</label>
              <input
                type="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@agrovest.africa"
                required
              />
            </div>

            <div>
              <label className="label">Password</label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  className="input pr-10"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                />
                <button type="button" onClick={() => setShowPw(!showPw)}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                  style={{ color: 'var(--text-muted)' }}>
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full justify-center py-2.5">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          {/* Demo credentials */}
          <div className="rounded-lg p-3 text-xs space-y-1"
            style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)' }}>
            <p className="font-medium" style={{ color: 'var(--text-secondary)' }}>Demo accounts</p>
            {[
              { label: 'Admin', email: 'admin@agrovest.africa' },
              { label: 'Farmer', email: 'emeka.okafor@mail.com' },
              { label: 'Agent', email: 'agent.ibrahim@agrovest.africa' },
            ].map(({ label, email: e }) => (
              <button key={e} onClick={() => setEmail(e)}
                className="flex items-center gap-2 w-full text-left hover:opacity-80 transition-opacity">
                <span className="badge badge-green">{label}</span>
                <span style={{ color: 'var(--text-muted)' }}>{e}</span>
              </button>
            ))}
            <p style={{ color: 'var(--text-muted)' }}>Password: <code className="font-mono">AgroVest@123</code></p>
          </div>

          {/* Register link */}
          <p className="text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            New to AgroVest?{' '}
            <a href="/register" className="font-medium hover:underline" style={{ color: 'var(--accent-green)' }}>
              Create an account
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
