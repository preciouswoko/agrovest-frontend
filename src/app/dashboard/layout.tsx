'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth';
import Sidebar from '@/components/layout/Sidebar';
import OfflineBanner from '@/components/offline/OfflineBanner';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { isAuthenticated, hydrate } = useAuthStore();
  const [mounted, setMounted] = useState(false);

  // Hydrate auth store from localStorage on client only
  useEffect(() => {
    hydrate();
    setMounted(true);
  }, [hydrate]);

  // Redirect to login if no token after mount
  useEffect(() => {
    if (!mounted) return;
    if (!isAuthenticated) {
      const token = localStorage.getItem('agrovest_token');
      if (!token) router.push('/login');
    }
  }, [mounted, isAuthenticated, router]);

  // Server and pre-mount client both render the full shell identically
  // (avoids the typeof window !== 'undefined' mismatch)
  // After mount, if not authenticated and no token, redirect happens via useEffect above
  if (!mounted) {
    // Render a minimal identical shell on both server and client first pass
    return (
      <div className="flex h-screen overflow-hidden" style={{ background: 'var(--bg-primary)' }}>
        <div className="w-56 flex-shrink-0" style={{ background: 'var(--bg-secondary)', borderRight: '1px solid var(--border)' }} />
        <div className="flex-1 flex flex-col overflow-hidden" />
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: 'var(--bg-primary)' }}>
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <OfflineBanner />
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
