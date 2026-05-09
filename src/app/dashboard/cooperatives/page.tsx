'use client';

import { useEffect, useState } from 'react';
import { cooperativesApi, formatDate } from '@/lib/api';
import type { CooperativeCluster } from '@/types';
import { Users, MapPin, Wheat, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';

// Normalise cooperative cluster — handles snake_case and camelCase from API
function normaliseCluster(r: Record<string, unknown>, idx: number): CooperativeCluster {
  return {
    id:                String(r.id                                                ?? `coop-${idx}`),
    name:              String(r.name                                              ?? 'Unnamed cluster'),
    state:             String(r.state                                             ?? '—'),
    lga:               String(r.lga                                               ?? '—'),
    leaderId:          String(r.leaderId          ?? r.leader_id    ?? r.agent_id ?? ''),
    leaderName:        String(r.leaderName        ?? r.leader_name
                                                  ?? r.agent_name                ?? 'Unknown'),
    memberCount:       Number(r.memberCount       ?? r.member_count
                                                  ?? r.max_members               ?? 0),
    totalLandHectares: Number(r.totalLandHectares ?? r.total_land_hectares
                                                  ?? r.credit_pool               ?? 0),
    primaryCrop:       String(r.primaryCrop       ?? r.primary_crop              ?? '—'),
    createdAt:         String(r.createdAt         ?? r.created_at                ?? ''),
  };
}

export default function CooperativesPage() {
  const [cooperatives, setCooperatives] = useState<CooperativeCluster[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await cooperativesApi.list();
      if (data.success) {
        const raw = data.data as unknown as Record<string, unknown>[];
        // Normalise every row and guarantee unique keys
        const normalised = raw
          .map((r, i) => normaliseCluster(r, i))
          // deduplicate by id — if two rows share same id (both empty), keep first
          .filter((c, i, arr) => arr.findIndex(x => x.id === c.id) === i);
        setCooperatives(normalised);
      }
    } catch {
      toast.error('Failed to load cooperatives');
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>
            Cooperative clusters
          </h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {cooperatives.length} active cluster{cooperatives.length !== 1 ? 's' : ''} across Nigeria
          </p>
        </div>
        <button onClick={load} className="btn-ghost">
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          Array(6).fill(0).map((_, i) => (
            <div key={`skeleton-${i}`} className="card p-5 space-y-3">
              <div className="skeleton h-5 w-40 rounded" />
              <div className="skeleton h-4 w-28 rounded" />
              <div className="skeleton h-4 w-full rounded" />
              <div className="skeleton h-4 w-full rounded" />
            </div>
          ))
        ) : cooperatives.length === 0 ? (
          <div className="col-span-3 text-center py-12">
            <Users className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p style={{ color: 'var(--text-muted)' }}>No cooperative clusters found</p>
          </div>
        ) : cooperatives.map((coop, idx) => {
          // Guaranteed unique key: real id first, then name-based, then index fallback
          const key = coop.id || `${coop.name}-${idx}` || `coop-${idx}`;
          const hectares   = coop.totalLandHectares ?? 0;
          const leaderInit = (coop.leaderName || '?').charAt(0).toUpperCase();

          return (
            <div key={key} className="card p-5">
              {/* Header */}
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1 min-w-0 mr-2">
                  <h3 className="font-display font-semibold text-sm leading-tight"
                    style={{ color: 'var(--text-primary)' }}>
                    {coop.name}
                  </h3>
                  <div className="flex items-center gap-1 text-xs mt-1"
                    style={{ color: 'var(--text-muted)' }}>
                    <MapPin className="w-3 h-3" />
                    {coop.state}{coop.lga && coop.lga !== '—' ? `, ${coop.lga}` : ''}
                  </div>
                </div>
                {coop.primaryCrop && coop.primaryCrop !== '—' && (
                  <span className="badge badge-green flex-shrink-0">{coop.primaryCrop}</span>
                )}
              </div>

              {/* Stats */}
              <div className="grid grid-cols-2 gap-2 mb-3">
                <div className="rounded-lg p-2.5" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="flex items-center gap-1 mb-1">
                    <Users className="w-3 h-3" style={{ color: 'var(--text-muted)' }} />
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Members</span>
                  </div>
                  <div className="font-display font-semibold text-base"
                    style={{ color: 'var(--text-primary)' }}>
                    {coop.memberCount ?? 0}
                  </div>
                </div>
                <div className="rounded-lg p-2.5" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="flex items-center gap-1 mb-1">
                    <Wheat className="w-3 h-3" style={{ color: 'var(--text-muted)' }} />
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Hectares</span>
                  </div>
                  <div className="font-display font-semibold text-base"
                    style={{ color: 'var(--text-primary)' }}>
                    {hectares.toFixed(0)}
                  </div>
                </div>
              </div>

              {/* Leader */}
              <div className="flex items-center gap-2 border-t pt-3"
                style={{ borderColor: 'var(--border)' }}>
                <div className="w-6 h-6 rounded-full flex items-center justify-center
                                text-xs font-medium flex-shrink-0"
                  style={{ background: '#2d6e2d', color: 'white' }}>
                  {leaderInit}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium truncate"
                    style={{ color: 'var(--text-secondary)' }}>
                    {coop.leaderName}
                  </div>
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Cluster leader</div>
                </div>
                {coop.createdAt && (
                  <div className="text-xs flex-shrink-0" style={{ color: 'var(--text-muted)' }}>
                    {formatDate(coop.createdAt)}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
