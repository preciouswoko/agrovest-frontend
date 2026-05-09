/**
 * AgroVest IndexedDB Layer
 *
 * Three object stores:
 *  - sync_queue   : outbound mutations waiting to be flushed to server
 *  - entity_cache : local read cache of server entities (farms, loans, alerts)
 *  - sync_meta    : watermarks, vector clocks, last sync timestamps
 */

const DB_NAME = 'agrovest_offline';
const DB_VERSION = 2;

export type SyncStatus = 'pending' | 'flushing' | 'applied' | 'conflicted' | 'rejected';
export type EntityType = 'Farm' | 'Loan' | 'Order' | 'Transaction' | 'Alert';
export type OperationType = 'CREATE' | 'UPDATE' | 'DELETE';

export interface QueuedOperation {
  operationId: string;          // UUID — idempotency key
  entityType: EntityType;
  entityId: string | null;      // null for CREATEs before server responds
  operation: OperationType;
  payload: Record<string, unknown>;
  clientTimestamp: string;      // ISO string
  vectorClock: Record<string, number>;
  status: SyncStatus;
  retryCount: number;
  lastError?: string;
  createdAt: string;
}

export interface CachedEntity {
  entityType: EntityType;
  entityId: string;
  data: Record<string, unknown>;
  cachedAt: string;
  serverSeq: number;
  isDirty: boolean;             // true if local mutation not yet confirmed
}

export interface SyncMeta {
  key: string;                  // 'watermark' | 'vectorClock' | 'clientId'
  value: unknown;
  updatedAt: string;
}

class AgroVestDB {
  private db: IDBDatabase | null = null;

  async open(): Promise<IDBDatabase> {
    if (this.db) return this.db;

    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);

      req.onupgradeneeded = (e) => {
        const db = (e.target as IDBOpenDBRequest).result;

        // sync_queue store
        if (!db.objectStoreNames.contains('sync_queue')) {
          const sq = db.createObjectStore('sync_queue', { keyPath: 'operationId' });
          sq.createIndex('by_status',     'status',      { unique: false });
          sq.createIndex('by_entity',     ['entityType', 'entityId'], { unique: false });
          sq.createIndex('by_created_at', 'createdAt',   { unique: false });
        }

        // entity_cache store
        if (!db.objectStoreNames.contains('entity_cache')) {
          const ec = db.createObjectStore('entity_cache', {
            keyPath: ['entityType', 'entityId']
          });
          ec.createIndex('by_type',   'entityType', { unique: false });
          ec.createIndex('by_dirty',  'isDirty',    { unique: false });
          ec.createIndex('by_seq',    'serverSeq',  { unique: false });
        }

        // sync_meta store
        if (!db.objectStoreNames.contains('sync_meta')) {
          db.createObjectStore('sync_meta', { keyPath: 'key' });
        }
      };

      req.onsuccess = (e) => {
        this.db = (e.target as IDBOpenDBRequest).result;
        resolve(this.db);
      };

      req.onerror = () => reject(req.error);
    });
  }

  // ─── Generic helpers ───────────────────────────────────────────────────────
  private tx(stores: string | string[], mode: IDBTransactionMode = 'readonly') {
    if (!this.db) throw new Error('DB not open');
    return this.db.transaction(stores, mode);
  }

  private promisify<T>(req: IDBRequest<T>): Promise<T> {
    return new Promise((res, rej) => {
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
  }

  // ─── Sync Queue ────────────────────────────────────────────────────────────
  async enqueue(op: Omit<QueuedOperation, 'operationId' | 'createdAt' | 'status' | 'retryCount'>): Promise<string> {
    const item: QueuedOperation = {
      ...op,
      operationId: crypto.randomUUID(),
      status: 'pending',
      retryCount: 0,
      createdAt: new Date().toISOString(),
    };
    const store = this.tx('sync_queue', 'readwrite').objectStore('sync_queue');
    await this.promisify(store.put(item));
    return item.operationId;
  }

  async getPendingOps(): Promise<QueuedOperation[]> {
    const store = this.tx('sync_queue').objectStore('sync_queue');
    const idx = store.index('by_status');
    const pending = await this.promisify(idx.getAll('pending'));
    const flushing = await this.promisify(idx.getAll('flushing'));
    return [...pending, ...flushing].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
  }

  async markFlushing(operationIds: string[]): Promise<void> {
    const store = this.tx('sync_queue', 'readwrite').objectStore('sync_queue');
    for (const id of operationIds) {
      const op = await this.promisify(store.get(id));
      if (op) { op.status = 'flushing'; await this.promisify(store.put(op)); }
    }
  }

  async markApplied(operationId: string, appliedEntityId?: string): Promise<void> {
    const store = this.tx('sync_queue', 'readwrite').objectStore('sync_queue');
    const op = await this.promisify(store.get(operationId));
    if (op) {
      op.status = 'applied';
      if (appliedEntityId) op.entityId = appliedEntityId;
      await this.promisify(store.put(op));
    }
  }

  async markConflicted(operationId: string, reason: string): Promise<void> {
    const store = this.tx('sync_queue', 'readwrite').objectStore('sync_queue');
    const op = await this.promisify(store.get(operationId));
    if (op) { op.status = 'conflicted'; op.lastError = reason; await this.promisify(store.put(op)); }
  }

  async markRejected(operationId: string, error: string): Promise<void> {
    const store = this.tx('sync_queue', 'readwrite').objectStore('sync_queue');
    const op = await this.promisify(store.get(operationId));
    if (op) { op.status = 'rejected'; op.retryCount++; op.lastError = error; await this.promisify(store.put(op)); }
  }

  async getPendingCount(): Promise<number> {
    const store = this.tx('sync_queue').objectStore('sync_queue');
    return this.promisify(store.index('by_status').count(IDBKeyRange.only('pending')));
  }

  async getConflictedOps(): Promise<QueuedOperation[]> {
    const store = this.tx('sync_queue').objectStore('sync_queue');
    return this.promisify(store.index('by_status').getAll('conflicted'));
  }

  async clearApplied(): Promise<number> {
    const store = this.tx('sync_queue', 'readwrite').objectStore('sync_queue');
    const applied = await this.promisify(store.index('by_status').getAllKeys('applied'));
    for (const key of applied) await this.promisify(store.delete(key));
    return applied.length;
  }

  // ─── Entity Cache ──────────────────────────────────────────────────────────
  async cacheEntity(entity: CachedEntity): Promise<void> {
    const store = this.tx('entity_cache', 'readwrite').objectStore('entity_cache');
    await this.promisify(store.put(entity));
  }

  async cacheEntities(entities: CachedEntity[]): Promise<void> {
    const tx = this.tx('entity_cache', 'readwrite');
    const store = tx.objectStore('entity_cache');
    for (const e of entities) store.put(e);
    await new Promise<void>((res, rej) => { tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); });
  }

  async getEntity(entityType: EntityType, entityId: string): Promise<CachedEntity | null> {
    const store = this.tx('entity_cache').objectStore('entity_cache');
    return (await this.promisify(store.get([entityType, entityId]))) ?? null;
  }

  async getEntitiesByType(entityType: EntityType): Promise<CachedEntity[]> {
    const store = this.tx('entity_cache').objectStore('entity_cache');
    return this.promisify(store.index('by_type').getAll(entityType));
  }

  async markEntityDirty(entityType: EntityType, entityId: string): Promise<void> {
    const store = this.tx('entity_cache', 'readwrite').objectStore('entity_cache');
    const e = await this.promisify(store.get([entityType, entityId]));
    if (e) { e.isDirty = true; await this.promisify(store.put(e)); }
  }

  async clearEntityCache(): Promise<void> {
    const store = this.tx('entity_cache', 'readwrite').objectStore('entity_cache');
    await this.promisify(store.clear());
  }

  // ─── Sync Meta ────────────────────────────────────────────────────────────
  async getMeta<T>(key: string): Promise<T | null> {
    const store = this.tx('sync_meta').objectStore('sync_meta');
    const row = await this.promisify(store.get(key));
    return row ? (row.value as T) : null;
  }

  async setMeta(key: string, value: unknown): Promise<void> {
    const store = this.tx('sync_meta', 'readwrite').objectStore('sync_meta');
    await this.promisify(store.put({ key, value, updatedAt: new Date().toISOString() }));
  }

  async getVectorClock(): Promise<Record<string, number>> {
    return (await this.getMeta<Record<string, number>>('vectorClock')) ?? {};
  }

  async incrementVectorClock(clientId: string): Promise<Record<string, number>> {
    const clock = await this.getVectorClock();
    clock[clientId] = (clock[clientId] ?? 0) + 1;
    await this.setMeta('vectorClock', clock);
    return clock;
  }

  async getClientId(): Promise<string> {
    let id = await this.getMeta<string>('clientId');
    if (!id) {
      id = `agv_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
      await this.setMeta('clientId', id);
    }
    return id;
  }

  async getLastServerSeq(): Promise<number> {
    return (await this.getMeta<number>('lastServerSeq')) ?? 0;
  }

  async setLastServerSeq(seq: number): Promise<void> {
    await this.setMeta('lastServerSeq', seq);
  }

  async getLastSyncAt(): Promise<string> {
    return (await this.getMeta<string>('lastSyncAt')) ?? new Date(0).toISOString();
  }

  async setLastSyncAt(ts: string): Promise<void> {
    await this.setMeta('lastSyncAt', ts);
  }
}

// Singleton
export const idb = new AgroVestDB();
