'use client';

import { useOffline } from '@/hooks/useOffline';
import { CloudUpload, WifiOff, AlertCircle, Loader2, CheckCircle } from 'lucide-react';
import clsx from 'clsx';

interface Props {
  compact?: boolean;
}

export default function SyncStatusIndicator({ compact = false }: Props) {
  const { isOnline, pendingOps, conflictedOps, isSyncing, triggerSync } = useOffline();

  if (compact) {
    // Tiny dot for sidebar use
    if (!isOnline)
      return <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" title="Offline" />;
    if (conflictedOps > 0)
      return <span className="w-2 h-2 rounded-full bg-red-500" title={`${conflictedOps} conflicts`} />;
    if (pendingOps > 0)
      return <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" title={`${pendingOps} pending`} />;
    if (isSyncing)
      return <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" title="Syncing" />;
    return null;
  }

  return (
    <button
      onClick={triggerSync}
      disabled={isSyncing || !isOnline}
      title={
        !isOnline ? 'Offline — changes queued'
        : isSyncing ? 'Syncing…'
        : conflictedOps > 0 ? `${conflictedOps} conflicts need review`
        : pendingOps > 0 ? `${pendingOps} pending — click to sync`
        : 'All synced'
      }
      className={clsx(
        'flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs transition-all',
        'disabled:cursor-not-allowed',
        !isOnline ? 'text-orange-400 bg-orange-950/40'
        : conflictedOps > 0 ? 'text-red-400 bg-red-950/40'
        : pendingOps > 0 ? 'text-blue-400 bg-blue-950/40 hover:bg-blue-950/60'
        : 'text-green-500 bg-forest-950/30'
      )}
    >
      {!isOnline ? (
        <><WifiOff className="w-3.5 h-3.5" /><span>Offline</span></>
      ) : isSyncing ? (
        <><Loader2 className="w-3.5 h-3.5 animate-spin" /><span>Syncing</span></>
      ) : conflictedOps > 0 ? (
        <><AlertCircle className="w-3.5 h-3.5" /><span>{conflictedOps} conflicts</span></>
      ) : pendingOps > 0 ? (
        <><CloudUpload className="w-3.5 h-3.5" /><span>{pendingOps} pending</span></>
      ) : (
        <><CheckCircle className="w-3.5 h-3.5" /><span>Synced</span></>
      )}
    </button>
  );
}
