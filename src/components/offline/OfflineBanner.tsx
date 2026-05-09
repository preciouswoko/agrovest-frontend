'use client';

import { useOffline } from '@/hooks/useOffline';
import { formatRelative } from '@/lib/api';
import {
  WifiOff, Wifi, RefreshCw, AlertTriangle, CheckCircle,
  CloudUpload, Loader2, AlertCircle
} from 'lucide-react';
import clsx from 'clsx';
import { useState } from 'react';

export default function OfflineBanner() {
  const {
    isOnline, connectionQuality, pendingOps, conflictedOps,
    isSyncing, lastSyncAt, lastSyncResult, lastError, triggerSync
  } = useOffline();

  const [dismissed, setDismissed] = useState(false);

  // Don't show banner if online, no pending ops, no conflicts, no errors
  const isClean = isOnline && pendingOps === 0 && conflictedOps === 0 && !lastError;
  if (isClean && dismissed) return null;
  if (isClean && !lastSyncResult) return null;

  const isOffline = !isOnline;
  const isSlow = connectionQuality === 'slow';

  return (
    <div className={clsx(
      'w-full px-4 py-2.5 flex items-center gap-3 text-sm transition-all duration-300',
      isOffline
        ? 'bg-orange-950/80 border-b border-orange-900/60'
        : conflictedOps > 0
        ? 'bg-red-950/80 border-b border-red-900/60'
        : isSlow
        ? 'bg-yellow-950/80 border-b border-yellow-900/60'
        : pendingOps > 0
        ? 'bg-blue-950/80 border-b border-blue-900/60'
        : 'bg-forest-950/60 border-b border-forest-900/40'
    )}>

      {/* Status icon */}
      <div className="flex-shrink-0">
        {isOffline ? (
          <WifiOff className="w-4 h-4 text-orange-400" />
        ) : isSyncing ? (
          <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />
        ) : conflictedOps > 0 ? (
          <AlertCircle className="w-4 h-4 text-red-400" />
        ) : pendingOps > 0 ? (
          <CloudUpload className="w-4 h-4 text-blue-400" />
        ) : isSlow ? (
          <AlertTriangle className="w-4 h-4 text-yellow-400" />
        ) : (
          <CheckCircle className="w-4 h-4 text-green-400" />
        )}
      </div>

      {/* Message */}
      <div className="flex-1 min-w-0">
        {isOffline ? (
          <span className="text-orange-300">
            <strong>You're offline.</strong> Changes are saved locally and will sync when you reconnect.
          </span>
        ) : isSyncing ? (
          <span className="text-blue-300">Syncing {pendingOps} pending operation{pendingOps !== 1 ? 's' : ''}…</span>
        ) : conflictedOps > 0 ? (
          <span className="text-red-300">
            <strong>{conflictedOps} conflict{conflictedOps !== 1 ? 's' : ''}</strong> require manual review.{' '}
            <a href="/dashboard/sync" className="underline hover:no-underline">Review conflicts →</a>
          </span>
        ) : pendingOps > 0 ? (
          <span className="text-blue-300">
            <strong>{pendingOps}</strong> operation{pendingOps !== 1 ? 's' : ''} waiting to sync.
          </span>
        ) : isSlow ? (
          <span className="text-yellow-300">Slow connection detected. Sync may take longer.</span>
        ) : lastSyncResult ? (
          <span className="text-green-300">
            Synced — {lastSyncResult.accepted} applied
            {lastSyncResult.deltaChanges > 0 ? `, ${lastSyncResult.deltaChanges} updates received` : ''}
            {lastSyncAt ? ` · ${formatRelative(lastSyncAt)}` : ''}
          </span>
        ) : lastError ? (
          <span className="text-red-300">Sync error: {lastError}</span>
        ) : null}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 flex-shrink-0">
        {!isOffline && (pendingOps > 0 || lastError) && (
          <button onClick={triggerSync} disabled={isSyncing}
            className="flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium
                       bg-white/10 hover:bg-white/15 text-white/80 transition-colors disabled:opacity-50">
            <RefreshCw className={clsx('w-3 h-3', isSyncing && 'animate-spin')} />
            Sync now
          </button>
        )}
        {isClean && (
          <button onClick={() => setDismissed(true)}
            className="text-white/40 hover:text-white/70 transition-colors text-lg leading-none">
            ×
          </button>
        )}
      </div>
    </div>
  );
}
