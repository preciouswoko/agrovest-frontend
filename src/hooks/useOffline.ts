'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { syncEngine, type SyncResult, type SyncEvent } from '@/lib/offline/syncEngine';
import { idb } from '@/lib/offline/idb';

export type ConnectionQuality = 'online' | 'slow' | 'offline';

export interface OfflineState {
  isOnline: boolean;
  connectionQuality: ConnectionQuality;
  pendingOps: number;
  conflictedOps: number;
  isSyncing: boolean;
  lastSyncAt: string | null;
  lastSyncResult: SyncResult | null;
  lastError: string | null;
  triggerSync: () => void;
}

export function useOffline(): OfflineState {
  // ── Fix: always start with true on server, sync real value after mount ──
  const [isOnline, setIsOnline] = useState(true);
  const [connectionQuality, setConnectionQuality] = useState<ConnectionQuality>('online');
  const [pendingOps, setPendingOps] = useState(0);
  const [conflictedOps, setConflictedOps] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [lastSyncResult, setLastSyncResult] = useState<SyncResult | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const syncDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ─── Connectivity detection ───────────────────────────────────────────────
  useEffect(() => {
    // Sync real online state after mount (client only)
    setIsOnline(navigator.onLine);
    setConnectionQuality(navigator.onLine ? 'online' : 'offline');

    const handleOnline = () => {
      setIsOnline(true);
      setConnectionQuality('online');
      setTimeout(() => syncEngine.sync(), 800);
    };

    const handleOffline = () => {
      setIsOnline(false);
      setConnectionQuality('offline');
      syncEngine.cancelRetry();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const conn = (navigator as Navigator & {
      connection?: { effectiveType?: string; addEventListener?: Function };
    }).connection;

    const handleConnectionChange = () => {
      if (!navigator.onLine) { setConnectionQuality('offline'); return; }
      const type = conn?.effectiveType;
      setConnectionQuality(type === 'slow-2g' || type === '2g' ? 'slow' : 'online');
    };

    conn?.addEventListener?.('change', handleConnectionChange);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // ─── Sync engine event subscription ──────────────────────────────────────
  useEffect(() => {
    const unsub = syncEngine.on((event: SyncEvent) => {
      switch (event.type) {
        case 'sync:start':
          setIsSyncing(true);
          setLastError(null);
          break;
        case 'sync:done':
          setIsSyncing(false);
          setLastSyncAt(event.timestamp);
          setLastSyncResult(event.payload as unknown as SyncResult);
          refreshCounts();
          break;
        case 'sync:error':
          setIsSyncing(false);
          setLastError((event.payload?.message as string) ?? 'Sync failed');
          break;
        case 'sync:conflict':
        case 'sync:flush_done':
          refreshCounts();
          break;
      }
    });
    return unsub;
  }, []);

  // ─── Service Worker message listener ──────────────────────────────────────
  useEffect(() => {
    const handleMessage = (e: MessageEvent) => {
      if (e.data?.type === 'SW_SYNC_TRIGGER') syncEngine.sync();
    };
    navigator.serviceWorker?.addEventListener('message', handleMessage);
    return () => navigator.serviceWorker?.removeEventListener('message', handleMessage);
  }, []);

  // ─── Poll pending counts every 10s ────────────────────────────────────────
  const refreshCounts = useCallback(async () => {
    try {
      await idb.open();
      const [pending, conflicted] = await Promise.all([
        idb.getPendingCount(),
        idb.getConflictedOps().then(ops => ops.length),
      ]);
      setPendingOps(pending);
      setConflictedOps(conflicted);
      const lastSync = await idb.getLastSyncAt();
      if (lastSync && lastSync !== new Date(0).toISOString()) setLastSyncAt(lastSync);
    } catch {}
  }, []);

  useEffect(() => {
    refreshCounts();
    const interval = setInterval(refreshCounts, 10_000);
    return () => clearInterval(interval);
  }, [refreshCounts]);

  // ─── Manual sync trigger (debounced) ─────────────────────────────────────
  const triggerSync = useCallback(() => {
    if (syncDebounceRef.current) clearTimeout(syncDebounceRef.current);
    syncDebounceRef.current = setTimeout(() => syncEngine.sync(), 300);
  }, []);

  return {
    isOnline, connectionQuality, pendingOps, conflictedOps,
    isSyncing, lastSyncAt, lastSyncResult, lastError, triggerSync,
  };
}
