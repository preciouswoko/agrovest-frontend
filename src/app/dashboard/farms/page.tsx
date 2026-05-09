'use client';

import { useEffect, useState, useCallback } from 'react';
import { farmsApi, formatDate } from '@/lib/api';
import type { Farm, SortOrder } from '@/types';
import { Search, ChevronUp, ChevronDown, MapPin, Droplets, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';

const STATES = ['All', 'Kano', 'Kaduna', 'Benue', 'Oyo', 'Lagos', 'Plateau', 'Enugu', 'Borno', 'Sokoto'];
const CROPS  = ['All', 'Maize', 'Rice', 'Cassava', 'Yam', 'Sorghum', 'Millet', 'Cowpea', 'Sesame', 'Tomato', 'Groundnut', 'Plantain', 'Palm Oil'];

// Normalise a farm row: accept both camelCase and snake_case from the API
function normaliseFarm(raw: Record<string, unknown>): Farm {
  return {
    id:                  (raw.id               ?? '') as string,
    farmerId:            (raw.farmerId          ?? raw.farmer_id          ?? '') as string,
    farmerName:          (raw.farmerName        ?? raw.farmer_name        ?? 'Unknown') as string,
    name:                (raw.name              ?? '') as string,
    state:               (raw.state             ?? '') as string,
    lga:                 (raw.lga               ?? '') as string,
    sizeHectares:        Number(raw.sizeHectares ?? raw.size_hectares     ?? 0),
    cropType:            (raw.cropType          ?? raw.crop_type          ?? '—') as string,
    soilType:            (raw.soilType          ?? raw.soil_type          ?? '—') as string,
    irrigationType:      (raw.irrigationType    ?? raw.irrigation_type    ?? '—') as string,
    latitude:            Number(raw.latitude    ?? 0),
    longitude:           Number(raw.longitude   ?? 0),
    ndvi:                Number(raw.ndvi        ?? raw.ndvi_score         ?? 0),
    lastSatelliteUpdate: (raw.lastSatelliteUpdate ?? raw.last_satellite   ?? '') as string,
    createdAt:           (raw.createdAt         ?? raw.created_at         ?? '') as string,
  };
}

function ndviBadge(ndvi: number) {
  if (ndvi >= 0.7) return <span className="badge badge-green">Excellent</span>;
  if (ndvi >= 0.5) return <span className="badge badge-yellow">Good</span>;
  if (ndvi >= 0.3) return <span className="badge badge-yellow">Fair</span>;
  return <span className="badge badge-red">Poor</span>;
}

type SortField = 'name' | 'sizeHectares' | 'ndvi' | 'cropType' | 'state';

export default function FarmsPage() {
  const [farms, setFarms]           = useState<Farm[]>([]);
  const [total, setTotal]           = useState(0);
  const [page, setPage]             = useState(1);
  const [loading, setLoading]       = useState(true);
  const [search, setSearch]         = useState('');
  const [stateFilter, setStateFilter] = useState('All');
  const [cropFilter, setCropFilter]   = useState('All');
  const [sortBy, setSortBy]         = useState<SortField>('name');
  const [sortOrder, setSortOrder]   = useState<SortOrder>('asc');
  const pageSize = 10;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await farmsApi.list({
        page, pageSize,
        state:     stateFilter !== 'All' ? stateFilter : undefined,
        cropType:  cropFilter  !== 'All' ? cropFilter  : undefined,
        sortBy, sortOrder,
      });
      if (data.success) {
        // Normalise every row to handle snake_case API responses
        let items = (data.data.items as unknown as Record<string, unknown>[]).map(normaliseFarm);
        if (search) {
          const q = search.toLowerCase();
          items = items.filter(f =>
            f.name.toLowerCase().includes(q) ||
            f.farmerName.toLowerCase().includes(q) ||
            f.lga.toLowerCase().includes(q)
          );
        }
        setFarms(items);
        setTotal(data.data.totalCount);
      }
    } catch {
      toast.error('Failed to load farms');
    }
    setLoading(false);
  }, [page, stateFilter, cropFilter, sortBy, sortOrder, search]);

  useEffect(() => { load(); }, [load]);

  const handleSort = (field: SortField) => {
    if (sortBy === field) setSortOrder(o => o === 'asc' ? 'desc' : 'asc');
    else { setSortBy(field); setSortOrder('asc'); }
  };

  const SortIcon = ({ field }: { field: SortField }) =>
    sortBy === field
      ? sortOrder === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
      : <ChevronDown className="w-3 h-3 opacity-30" />;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>Farms</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {total.toLocaleString()} farms registered across Nigeria
          </p>
        </div>
        <button onClick={load} className="btn-ghost">
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--text-muted)' }} />
          <input
            className="input pl-9"
            placeholder="Search farms, farmers, LGA…"
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <select className="input w-auto" value={stateFilter}
          onChange={e => { setStateFilter(e.target.value); setPage(1); }}>
          {STATES.map(s => <option key={s}>{s}</option>)}
        </select>
        <select className="input w-auto" value={cropFilter}
          onChange={e => { setCropFilter(e.target.value); setPage(1); }}>
          {CROPS.map(c => <option key={c}>{c}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <table className="w-full">
          <thead style={{ background: 'var(--bg-elevated)', borderBottom: '1px solid var(--border)' }}>
            <tr>
              {[
                { label: 'Farm',      field: 'name'         as SortField },
                { label: 'Farmer',    field: null },
                { label: 'State / LGA', field: 'state'      as SortField },
                { label: 'Crop',      field: 'cropType'     as SortField },
                { label: 'Size (ha)', field: 'sizeHectares' as SortField },
                { label: 'NDVI',      field: 'ndvi'         as SortField },
                { label: 'GPS',       field: null },
                { label: 'Added',     field: null },
              ].map(({ label, field }) => (
                <th key={label} className="th">
                  {field ? (
                    <button onClick={() => handleSort(field)}
                      className="flex items-center gap-1 hover:opacity-80">
                      {label} <SortIcon field={field} />
                    </button>
                  ) : label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array(8).fill(0).map((_, i) => (
                <tr key={i} className="table-row">
                  {Array(8).fill(0).map((_, j) => (
                    <td key={j} className="td"><div className="skeleton h-4 rounded w-20" /></td>
                  ))}
                </tr>
              ))
            ) : farms.length === 0 ? (
              <tr>
                <td colSpan={8} className="td text-center py-12">
                  <MapPin className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  <p style={{ color: 'var(--text-muted)' }}>No farms found</p>
                </td>
              </tr>
            ) : farms.map(farm => (
              <tr key={farm.id} className="table-row">
                <td className="td">
                  <div className="font-medium text-sm" style={{ color: 'var(--text-primary)' }}>{farm.name}</div>
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{farm.soilType}</div>
                </td>
                <td className="td">{farm.farmerName}</td>
                <td className="td">
                  <div>{farm.state}</div>
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{farm.lga}</div>
                </td>
                <td className="td">
                  <span className="badge badge-green">{farm.cropType}</span>
                </td>
                {/* Safe toFixed — value guaranteed to be a number after normalise */}
                <td className="td font-mono text-xs">{farm.sizeHectares.toFixed(1)}</td>
                <td className="td">
                  <div className="flex items-center gap-2">
                    <div className="w-16 h-1.5 rounded-full" style={{ background: 'var(--bg-elevated)' }}>
                      <div className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.min(farm.ndvi * 100, 100)}%`,
                          background: farm.ndvi >= 0.5
                            ? 'var(--accent-green)'
                            : farm.ndvi >= 0.3 ? '#eab308' : '#ef4444',
                        }} />
                    </div>
                    <span className="font-mono text-xs">{farm.ndvi.toFixed(2)}</span>
                  </div>
                  <div className="mt-1">{ndviBadge(farm.ndvi)}</div>
                </td>
                <td className="td">
                  <div className="flex items-center gap-1 text-xs font-mono"
                    style={{ color: 'var(--text-muted)' }}>
                    <Droplets className="w-3 h-3" />
                    {farm.latitude.toFixed(4)}, {farm.longitude.toFixed(4)}
                  </div>
                </td>
                <td className="td text-xs">{farm.createdAt ? formatDate(farm.createdAt) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Pagination */}
        {total > pageSize && (
          <div className="flex items-center justify-between px-5 py-3 border-t"
            style={{ borderColor: 'var(--border)' }}>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}
            </span>
            <div className="flex gap-2">
              <button className="btn-secondary py-1 px-3 text-xs"
                onClick={() => setPage(p => p - 1)} disabled={page === 1}>
                Previous
              </button>
              <button className="btn-secondary py-1 px-3 text-xs"
                onClick={() => setPage(p => p + 1)} disabled={page * pageSize >= total}>
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
