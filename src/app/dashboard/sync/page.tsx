'use client';

import { useEffect, useState, useCallback } from 'react';
import { apiClient, formatDate } from '@/lib/api';
import type { ApiResponse } from '@/types';
import { AlertCircle, CheckCircle, Server, Smartphone, GitMerge, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';

interface SyncConflict {
  id: number;
  syncQueueId: number;
  entityType: string;
  entityId: string;
  clientId: string;
  userName: string;
  clientPayload: Record<string, unknown>;
  serverSnapshot: Record<string, unknown>;
  resolution: string;
  autoResolved: boolean;
  notes: string | null;
  createdAt: string;
}

function JsonDiff({ label, data, icon }: {
  label: string; data: Record<string, unknown>; icon: React.ReactNode
}) {
  return (
    <div className="flex-1 min-w-0">
      <div className="flex items-center gap-2 mb-2 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
        {icon} {label}
      </div>
      <pre className="text-xs p-3 rounded-lg overflow-auto max-h-48 leading-relaxed"
        style={{ background: 'var(--bg-primary)', border: '1px solid var(--border)', color: 'var(--text-secondary)' }}>
        {JSON.stringify(data, null, 2)}
      </pre>
    </div>
  );
}

export default function SyncConflictsPage() {
  const [conflicts, setConflicts] = useState<SyncConflict[]>([]);
  const [loading, setLoading] = useState(true);
  const [resolving, setResolving] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await apiClient.get<ApiResponse<SyncConflict[]>>('/sync/conflicts');
      if (data.success) setConflicts(data.data);
    } catch { toast.error('Failed to load conflicts'); }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const resolve = async (id: number, resolution: 'ServerWins' | 'ClientWins' | 'Merged', notes?: string) => {
    setResolving(id);
    try {
      await apiClient.post(`/sync/conflicts/${id}/resolve`, { resolution, notes });
      toast.success(`Conflict resolved: ${resolution}`);
      setConflicts(prev => prev.filter(c => c.id !== id));
    } catch { toast.error('Failed to resolve conflict'); }
    setResolving(null);
  };

  const unresolvedCount = conflicts.filter(c => !c.autoResolved).length;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>
            Sync Conflicts
          </h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {unresolvedCount > 0
              ? `${unresolvedCount} conflict${unresolvedCount > 1 ? 's' : ''} need manual review`
              : 'No unresolved conflicts'}
          </p>
        </div>
        <button onClick={load} className="btn-ghost"><RefreshCw className="w-4 h-4" /> Refresh</button>
      </div>

      {/* Conflict cards */}
      {loading ? (
        Array(3).fill(0).map((_, i) => (
          <div key={i} className="card p-5 space-y-3">
            <div className="skeleton h-5 w-48 rounded" />
            <div className="skeleton h-32 w-full rounded" />
          </div>
        ))
      ) : conflicts.length === 0 ? (
        <div className="card p-12 text-center">
          <CheckCircle className="w-10 h-10 mx-auto mb-3 text-green-400" />
          <p className="font-display font-medium mb-1" style={{ color: 'var(--text-primary)' }}>No conflicts</p>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            All sync operations resolved successfully
          </p>
        </div>
      ) : conflicts.map(conflict => (
        <div key={conflict.id} className="card overflow-hidden"
          style={{ borderLeft: `3px solid ${conflict.autoResolved ? '#4ade80' : '#f87171'}` }}>

          {/* Card header */}
          <div className="px-5 py-4 border-b flex items-center justify-between"
            style={{ borderColor: 'var(--border)', background: 'var(--bg-elevated)' }}>
            <div className="flex items-center gap-3">
              <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm" style={{ color: 'var(--text-primary)' }}>
                    {conflict.entityType} conflict
                  </span>
                  <span className="badge badge-gray font-mono text-xs">{conflict.entityId}</span>
                  {conflict.autoResolved && (
                    <span className="badge badge-green text-xs">Auto-resolved</span>
                  )}
                </div>
                <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  From <strong>{conflict.userName}</strong> · Device {conflict.clientId.slice(-8)} · {formatDate(conflict.createdAt)}
                </div>
              </div>
            </div>
            <span className="badge badge-yellow text-xs">{conflict.resolution}</span>
          </div>

          {/* Diff view */}
          <div className="p-5 flex gap-4">
            <JsonDiff
              label="Client version (offline edit)"
              data={conflict.clientPayload}
              icon={<Smartphone className="w-3.5 h-3.5" />}
            />
            <div className="w-px flex-shrink-0" style={{ background: 'var(--border)' }} />
            <JsonDiff
              label="Server version (current)"
              data={conflict.serverSnapshot}
              icon={<Server className="w-3.5 h-3.5" />}
            />
          </div>

          {/* Notes */}
          {conflict.notes && (
            <div className="px-5 pb-3 text-xs" style={{ color: 'var(--text-muted)' }}>
              <strong>Note:</strong> {conflict.notes}
            </div>
          )}

          {/* Resolution actions */}
          {!conflict.autoResolved && (
            <div className="px-5 py-4 border-t flex items-center gap-3"
              style={{ borderColor: 'var(--border)', background: 'var(--bg-elevated)' }}>
              <span className="text-xs mr-2" style={{ color: 'var(--text-muted)' }}>Resolve as:</span>

              <button
                onClick={() => resolve(conflict.id, 'ServerWins', 'Admin chose server version')}
                disabled={resolving === conflict.id}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
                           border transition-all disabled:opacity-50"
                style={{ borderColor: '#3a5c3a', color: 'var(--text-secondary)' }}>
                <Server className="w-3.5 h-3.5" /> Keep Server
              </button>

              <button
                onClick={() => resolve(conflict.id, 'ClientWins', 'Admin chose client (offline) version')}
                disabled={resolving === conflict.id}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
                           border transition-all disabled:opacity-50"
                style={{ borderColor: '#3a5c3a', color: 'var(--text-secondary)' }}>
                <Smartphone className="w-3.5 h-3.5" /> Keep Client
              </button>

              <button
                onClick={() => resolve(conflict.id, 'Merged', 'Admin manually merged fields')}
                disabled={resolving === conflict.id}
                className="btn-primary text-xs py-1.5">
                <GitMerge className="w-3.5 h-3.5" /> Merge
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
