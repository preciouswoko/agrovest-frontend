/**
 * AgroVest Sync Engine
 *
 * Orchestrates:
 *   1. FLUSH  — sends pending IndexedDB ops to POST /api/sync/flush
 *   2. PULL   — fetches server deltas via POST /api/sync/delta
 *   3. RETRY  — exponential backoff for transient failures
 *   4. EVENTS — emits sync lifecycle events for UI to subscribe
 */

import { idb, type QueuedOperation } from './idb';
import { apiClient } from '../api';

export type SyncEventType =
  | 'sync:start'
  | 'sync:flush_start'
  | 'sync:flush_done'
  | 'sync:pull_start'
  | 'sync:pull_done'
  | 'sync:conflict'
  | 'sync:error'
  | 'sync:done'
  | 'sync:idle';

export interface SyncEvent {
  type: SyncEventType;
  payload?: Record<string, unknown>;
  timestamp: string;
}

export interface SyncResult {
  accepted: number;
  conflicted: number;
  rejected: number;
  skipped: number;
  deltaChanges: number;
  durationMs: number;
}

type SyncListener = (event: SyncEvent) => void;

class SyncEngine {
  private listeners: Set<SyncListener> = new Set();
  private isSyncing = false;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private retryCount = 0;
  private readonly MAX_RETRIES = 5;
  private readonly BATCH_SIZE = 100; // ops per flush request

  // ─── Event Bus ─────────────────────────────────────────────────────────────
  on(listener: SyncListener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(type: SyncEventType, payload?: Record<string, unknown>) {
    const event: SyncEvent = { type, payload, timestamp: new Date().toISOString() };
    this.listeners.forEach(l => {
      try { l(event); } catch {}
    });
  }

  // ─── Main Sync Trigger ─────────────────────────────────────────────────────
  async sync(): Promise<SyncResult | null> {
    if (this.isSyncing) return null;
    if (!navigator.onLine) {
      this.emit('sync:idle', { reason: 'offline' });
      return null;
    }

    this.isSyncing = true;
    const started = Date.now();
    this.emit('sync:start');

    try {
      await idb.open();
      const clientId = await idb.getClientId();
      const token = localStorage.getItem('agrovest_token');
      if (!token) { this.isSyncing = false; return null; }

      // ── Phase 1: FLUSH pending mutations ────────────────────────────────────
      this.emit('sync:flush_start');
      const flushResult = await this.flush(clientId);

      // ── Phase 2: PULL delta from server ─────────────────────────────────────
      this.emit('sync:pull_start');
      const deltaChanges = await this.pullDelta(clientId);

      // ── Clean up applied ops from IndexedDB ──────────────────────────────────
      await idb.clearApplied();

      const result: SyncResult = {
        accepted:     flushResult.accepted,
        conflicted:   flushResult.conflicted,
        rejected:     flushResult.rejected,
        skipped:      flushResult.skipped,
        deltaChanges,
        durationMs:   Date.now() - started,
      };

      this.emit('sync:done', result as unknown as Record<string, unknown>);
      this.retryCount = 0;
      this.isSyncing = false;
      return result;

    } catch (err) {
      this.isSyncing = false;
      const message = err instanceof Error ? err.message : String(err);
      this.emit('sync:error', { message, retryCount: this.retryCount });
      this.scheduleRetry();
      return null;
    }
  }

  // ─── Flush: IndexedDB queue → server ─────────────────────────────────────
  private async flush(clientId: string) {
    const pending = await idb.getPendingOps();

    if (pending.length === 0) {
      this.emit('sync:flush_done', { accepted: 0, conflicted: 0, total: 0 });
      return { accepted: 0, conflicted: 0, rejected: 0, skipped: 0 };
    }

    let totalAccepted = 0, totalConflicted = 0, totalRejected = 0, totalSkipped = 0;

    // Send in batches to avoid overwhelming the server
    for (let i = 0; i < pending.length; i += this.BATCH_SIZE) {
      const batch = pending.slice(i, i + this.BATCH_SIZE);
      await idb.markFlushing(batch.map(o => o.operationId));

      const vectorClock = await idb.getVectorClock();

      const { data } = await apiClient.post('/sync/flush', {
        clientId,
        clientVersion: '1.0.0',
        clientTimestamp: new Date().toISOString(),
        vectorClock,
        operations: batch.map(toServerOp),
      });

      if (data.success) {
        const res = data.data;
        totalAccepted   += res.accepted;
        totalConflicted += res.conflicted;
        totalRejected   += res.rejected;
        totalSkipped    += res.skipped;

        // Update IndexedDB op statuses from server response
        for (const result of res.results) {
          if (result.status === 'Applied') {
            await idb.markApplied(result.operationId, result.appliedEntityId);
          } else if (result.status === 'Conflicted') {
            await idb.markConflicted(result.operationId, result.conflictReason ?? 'Conflict');
            this.emit('sync:conflict', {
              operationId: result.operationId,
              reason: result.conflictReason,
              resolution: result.conflictResolution,
            });
          } else if (result.status === 'Rejected') {
            await idb.markRejected(result.operationId, result.conflictReason ?? 'Rejected');
          }
        }

        // Update server sequence watermark
        if (res.serverSeq) await idb.setLastServerSeq(res.serverSeq);
      }
    }

    this.emit('sync:flush_done', {
      accepted: totalAccepted, conflicted: totalConflicted,
      rejected: totalRejected, total: pending.length,
    });

    return { accepted: totalAccepted, conflicted: totalConflicted, rejected: totalRejected, skipped: totalSkipped };
  }

  // ─── Delta pull: server → IndexedDB cache ────────────────────────────────
  private async pullDelta(clientId: string): Promise<number> {
    const lastServerSeq = await idb.getLastServerSeq();
    const lastSyncAt = await idb.getLastSyncAt();

    const { data } = await apiClient.post('/sync/delta', {
      clientId,
      lastServerSeq,
      lastSyncAt,
      entityTypes: ['Farm', 'Loan', 'Alert'],
    });

    if (!data.success) return 0;

    const delta = data.data;

    // Store entities into IndexedDB cache
    const toCache = delta.changes.map((change: {
      entityType: string; entityId: string; snapshot: Record<string, unknown>
    }) => ({
      entityType: change.entityType,
      entityId:   change.entityId,
      data:       change.snapshot,
      cachedAt:   new Date().toISOString(),
      serverSeq:  delta.serverSeq,
      isDirty:    false,
    }));

    if (toCache.length > 0) await idb.cacheEntities(toCache);

    await idb.setLastServerSeq(delta.serverSeq);
    await idb.setLastSyncAt(new Date().toISOString());

    this.emit('sync:pull_done', { changes: delta.totalChanges, serverSeq: delta.serverSeq });
    return delta.totalChanges;
  }

  // ─── Retry with exponential backoff ────────────────────────────────────────
  private scheduleRetry() {
    if (this.retryCount >= this.MAX_RETRIES) return;
    const delay = Math.min(1000 * 2 ** this.retryCount, 30_000); // max 30s
    this.retryCount++;
    this.retryTimer = setTimeout(() => this.sync(), delay);
  }

  cancelRetry() {
    if (this.retryTimer) { clearTimeout(this.retryTimer); this.retryTimer = null; }
    this.retryCount = 0;
  }

  get syncing() { return this.isSyncing; }
}

// ─── Singleton ────────────────────────────────────────────────────────────────
export const syncEngine = new SyncEngine();

// ─── Helper: convert IndexedDB op to server DTO ───────────────────────────────
function toServerOp(op: QueuedOperation) {
  return {
    operationId:     op.operationId,
    entityType:      op.entityType,
    entityId:        op.entityId,
    operation:       op.operation,
    clientTimestamp: op.clientTimestamp,
    vectorClock:     op.vectorClock,
    payload:         op.payload,
  };
}

// ─── Offline-aware API wrapper ────────────────────────────────────────────────
/**
 * Use this instead of apiClient.post for mutations that need offline support.
 * When online: calls API directly, on success also writes to cache.
 * When offline: writes to IndexedDB queue and updates local cache optimistically.
 */
export async function offlineMutate<T>(opts: {
  entityType: QueuedOperation['entityType'];
  entityId: string | null;
  operation: QueuedOperation['operation'];
  payload: Record<string, unknown>;
  apiCall: () => Promise<{ data: { success: boolean; data: T } }>;
  optimisticData?: Record<string, unknown>;
}): Promise<{ data: T | null; queued: boolean }> {
  await idb.open();
  const clientId = await idb.getClientId();
  const vectorClock = await idb.incrementVectorClock(clientId);

  if (navigator.onLine) {
    try {
      const res = await opts.apiCall();
      if (res.data.success) {
        // Cache the confirmed result
        if (opts.entityId && opts.optimisticData) {
          await idb.cacheEntity({
            entityType: opts.entityType,
            entityId: opts.entityId,
            data: opts.optimisticData,
            cachedAt: new Date().toISOString(),
            serverSeq: 0,
            isDirty: false,
          });
        }
        return { data: res.data.data, queued: false };
      }
    } catch {
      // Fall through to queue if API fails (network error mid-request)
    }
  }

  // Offline or API failure — queue the operation
  await idb.enqueue({
    entityType: opts.entityType,
    entityId: opts.entityId,
    operation: opts.operation,
    payload: opts.payload,
    clientTimestamp: new Date().toISOString(),
    vectorClock,
  });

  // Apply optimistic update to local cache
  if (opts.optimisticData && opts.entityId) {
    await idb.cacheEntity({
      entityType: opts.entityType,
      entityId: opts.entityId,
      data: opts.optimisticData,
      cachedAt: new Date().toISOString(),
      serverSeq: 0,
      isDirty: true,
    });
  }

  return { data: null, queued: true };
}
