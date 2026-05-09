'use client';

import { useEffect, useState, useCallback } from 'react';
import { surveyApi } from '@/lib/api';
import { useParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import { MapPin, Ruler, Trees, FileText, Play, Download, ArrowLeft, Plus, CheckCircle, Map } from 'lucide-react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import clsx from 'clsx';

const SurveyMap = dynamic(() => import('@/components/survey/SurveyMap'), { ssr: false });

const STAGES = ['Fieldwork', 'Processing', 'Drafting', 'Reporting', 'Complete'];
const STAGE_COLORS: Record<string, string> = {
  Fieldwork: '#60a5fa', Processing: '#eab308',
  Drafting: '#a78bfa', Reporting: '#f97316',
  Complete: '#4ade80', Cancelled: '#6b7280',
};

type Tab = 'map' | 'overview' | 'trees' | 'compute' | 'report';
interface BoundaryPoint { lat: number; lng: number; label: string; accuracy?: number }
interface SurveyDetail {
  job: Record<string, unknown>;
  points: Record<string, unknown>[];
  legs: Record<string, unknown>[];
  computation: Record<string, unknown> | null;
  trees: Record<string, unknown>[];
  benchmarks: Record<string, unknown>[];
}

function pointLabel(idx: number): string {
  if (idx < 26) return String.fromCharCode(65 + idx);
  return String.fromCharCode(65 + Math.floor(idx / 26) - 1) + String.fromCharCode(65 + (idx % 26));
}

export default function SurveyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [detail,    setDetail]    = useState<SurveyDetail | null>(null);
  const [tab,       setTab]       = useState<Tab>('map');
  const [loading,   setLoading]   = useState(true);
  const [computing, setComputing] = useState(false);
  const [saving,    setSaving]    = useState(false);
  const [mapPoints, setMapPoints] = useState<BoundaryPoint[]>([]);
  const [mapMode,   setMapMode]   = useState<'click' | 'walk'>('click');
  const [isWalking, setIsWalking] = useState(false);
  const [treeForm, setTreeForm] = useState({ treeNumber: 1, species: '', latitude: '', longitude: '', diameterCm: '', heightM: '', condition: 'Good' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await surveyApi.get(id);
      if (data.success) {
        setDetail(data.data);
        const pts = (data.data.points as Record<string, unknown>[])
          .sort((a, b) => Number(a.pointNumber ?? 0) - Number(b.pointNumber ?? 0))
          .map((p, i) => ({ lat: Number(p.latitude ?? 0), lng: Number(p.longitude ?? 0), label: String(p.label ?? pointLabel(i)) }));
        setMapPoints(pts);
      }
    } catch { toast.error('Failed to load survey'); }
    setLoading(false);
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const handleAddPoint = useCallback(async (lat: number, lng: number, label: string, accuracy?: number) => {
    setMapPoints(prev => [...prev, { lat, lng, label, accuracy }]);
    try {
      await surveyApi.addPoint(id, { pointNumber: mapPoints.length + 1, label, latitude: lat, longitude: lng, gpsAccuracyM: accuracy ?? null, numReadings: 1 });
    } catch { /* silently fail — user can save batch */ }
  }, [id, mapPoints.length]);

  const handleRemovePoint = useCallback((idx: number) => {
    setMapPoints(prev => prev.filter((_, i) => i !== idx).map((p, i) => ({ ...p, label: pointLabel(i) })));
  }, []);

  const handleClearAll = useCallback(() => { setMapPoints([]); }, []);

  const saveAllPoints = useCallback(async () => {
    if (mapPoints.length < 3) return toast.error('Add at least 3 boundary points');
    setSaving(true);
    try {
      for (let i = 0; i < mapPoints.length; i++) {
        await surveyApi.addPoint(id, { pointNumber: i + 1, label: mapPoints[i].label, latitude: mapPoints[i].lat, longitude: mapPoints[i].lng, gpsAccuracyM: mapPoints[i].accuracy ?? null, numReadings: 1 });
      }
      toast.success(`${mapPoints.length} points saved`);
      load();
    } catch { toast.error('Failed to save points'); }
    setSaving(false);
  }, [id, mapPoints, load]);

  const compute = async () => {
    if (mapPoints.length < 3) return toast.error('Add at least 3 boundary points first');
    setComputing(true);
    try {
      const { data } = await surveyApi.compute(id);
      if (data.success) { toast.success(`Area: ${data.data.areaHectares?.toFixed(4)} ha`); load(); setTab('compute'); }
    } catch (e: unknown) {
      toast.error((e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Computation failed');
    }
    setComputing(false);
  };

  const advanceStatus = async () => {
    const curr = String(detail?.job?.status ?? '');
    const idx = STAGES.indexOf(curr);
    if (idx < 0 || idx >= STAGES.length - 1) return;
    await surveyApi.updateStatus(id, STAGES[idx + 1]);
    toast.success(`Status → ${STAGES[idx + 1]}`);
    load();
  };

  const addTree = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await surveyApi.addTree(id, { treeNumber: treeForm.treeNumber, species: treeForm.species || null, latitude: parseFloat(treeForm.latitude), longitude: parseFloat(treeForm.longitude), diameterCm: treeForm.diameterCm ? parseFloat(treeForm.diameterCm) : null, heightM: treeForm.heightM ? parseFloat(treeForm.heightM) : null, condition: treeForm.condition });
      toast.success('Tree added');
      setTreeForm(f => ({ ...f, treeNumber: f.treeNumber + 1, species: '', diameterCm: '', heightM: '' }));
      load();
    } catch { toast.error('Failed to add tree'); }
  };

  if (loading) return <div className="p-6"><div className="skeleton h-96 rounded card" /></div>;
  if (!detail) return <div className="p-6 text-center" style={{ color: 'var(--text-muted)' }}>Survey not found</div>;

  const job = detail.job;
  const status = String(job.status ?? 'Fieldwork');
  const stageIdx = STAGES.indexOf(status);
  const comp = detail.computation;
  const mapCenter = mapPoints.length > 0 ? { lat: mapPoints[0].lat, lng: mapPoints[0].lng } : { lat: 10.0, lng: 8.0 };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-4">
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-3">
          <Link href="/dashboard/surveys" className="btn-ghost mt-1"><ArrowLeft className="w-4 h-4" /></Link>
          <div>
            <h1 className="font-display text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>{String(job.title ?? 'Survey')}</h1>
            <div className="flex items-center gap-2 mt-1" style={{ color: 'var(--text-muted)' }}>
              <MapPin className="w-3.5 h-3.5" />
              <span className="text-sm">{String(job.farmName ?? '—')}{job.farmState ? `, ${job.farmState}` : ''}</span>
              <span className="badge badge-blue text-xs">{String(job.surveyType ?? 'Boundary')}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {stageIdx < STAGES.length - 1 && <button onClick={advanceStatus} className="btn-secondary text-xs py-1.5">→ {STAGES[stageIdx + 1]}</button>}
          {mapPoints.length >= 3 && <button onClick={compute} disabled={computing} className="btn-primary text-xs py-1.5"><Play className="w-3.5 h-3.5" />{computing ? 'Computing…' : 'Compute area'}</button>}
        </div>
      </div>

      {/* Pipeline */}
      <div className="card p-4">
        <div className="flex items-center">
          {STAGES.map((stage, i) => (
            <div key={stage} className="flex items-center flex-1">
              <div className="flex flex-col items-center flex-1">
                <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium mb-1"
                  style={{ background: i <= stageIdx ? STAGE_COLORS[stage] : 'var(--bg-elevated)', color: i <= stageIdx ? 'white' : 'var(--text-muted)', border: `1px solid ${i <= stageIdx ? STAGE_COLORS[stage] : 'var(--border)'}` }}>
                  {i < stageIdx ? '✓' : i + 1}
                </div>
                <span className="text-xs" style={{ color: i <= stageIdx ? STAGE_COLORS[stage] : 'var(--text-muted)' }}>{stage}</span>
              </div>
              {i < STAGES.length - 1 && <div className="h-0.5 flex-1 -mt-4" style={{ background: i < stageIdx ? STAGE_COLORS[STAGES[i + 1]] : 'var(--border)' }} />}
            </div>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b" style={{ borderColor: 'var(--border)' }}>
        {([
          ['map',     `Map (${mapPoints.length} pts)`, <Map      key="m" className="w-3.5 h-3.5" />],
          ['overview','Overview',                       <Ruler    key="r" className="w-3.5 h-3.5" />],
          ['trees',   `Trees (${detail.trees.length})`,<Trees    key="t" className="w-3.5 h-3.5" />],
          ['compute', 'Computation',                    <Play     key="p" className="w-3.5 h-3.5" />],
          ['report',  'Report',                         <FileText key="f" className="w-3.5 h-3.5" />],
        ] as [Tab, string, React.ReactNode][]).map(([t, label, icon]) => (
          <button key={t} onClick={() => setTab(t)}
            className={clsx('flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 -mb-px transition-all', tab === t ? 'border-forest-500' : 'border-transparent')}
            style={{ color: tab === t ? 'var(--accent-green)' : 'var(--text-muted)' }}>
            {icon}{label}
          </button>
        ))}
      </div>

      {/* Map tab */}
      {tab === 'map' && (
        <div>
          <SurveyMap points={mapPoints} onAddPoint={handleAddPoint} onRemovePoint={handleRemovePoint} onClearAll={handleClearAll}
            centerLat={mapCenter.lat} centerLng={mapCenter.lng} mode={mapMode} onModeChange={setMapMode}
            isWalking={isWalking} onStartWalk={() => setIsWalking(true)} onStopWalk={() => setIsWalking(false)} />
          {mapPoints.length >= 3 && (
            <div className="flex gap-3 mt-3">
              <button onClick={saveAllPoints} disabled={saving} className="btn-secondary text-xs py-2 px-4">{saving ? 'Saving…' : `💾 Save ${mapPoints.length} points`}</button>
              <button onClick={compute} disabled={computing} className="btn-primary text-xs py-2 px-4"><Play className="w-3.5 h-3.5" />{computing ? 'Computing…' : 'Compute & get area'}</button>
            </div>
          )}
        </div>
      )}

      {/* Overview tab */}
      {tab === 'overview' && (
        <div className="grid grid-cols-2 gap-4">
          <div className="card p-5 space-y-2">
            <h3 className="font-medium text-sm mb-3" style={{ color: 'var(--text-primary)' }}>Survey info</h3>
            {([['Agent', String(job.agentName ?? '—')],['Client', String(job.clientName ?? '—')],['Field date', String(job.fieldDate ?? '—')],['Datum', String(job.datum ?? 'WGS84')],['Equipment', String(job.equipmentUsed ?? '—')],['Landmark', String(job.nearestLandmark ?? '—')]] as [string,string][]).map(([l,v]) => (
              <div key={l} className="flex items-start gap-2 text-sm">
                <span className="w-28 flex-shrink-0 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>{l}</span>
                <span style={{ color: 'var(--text-secondary)' }}>{v}</span>
              </div>
            ))}
          </div>
          <div className="card p-5">
            <h3 className="font-medium text-sm mb-3" style={{ color: 'var(--text-primary)' }}>Computed results</h3>
            {comp ? ([['Area (ha)', `${Number(comp.areaHectares ?? 0).toFixed(6)} ha`],['Area (m²)', `${Number(comp.areaSqm ?? 0).toFixed(2)} m²`],['Area (acres)', `${Number(comp.areaAcres ?? 0).toFixed(6)} ac`],['Perimeter', `${Number(comp.totalPerimeterM ?? 0).toFixed(3)} m`],['Precision', String(comp.relativePrecision ?? '—')]] as [string,string][]).map(([l,v]) => (
              <div key={l} className="flex justify-between py-1.5 border-b text-sm" style={{ borderColor: 'var(--border)' }}>
                <span style={{ color: 'var(--text-muted)' }}>{l}</span>
                <span className="font-mono text-xs font-medium" style={{ color: 'var(--text-primary)' }}>{v}</span>
              </div>
            )) : <p className="text-sm text-center py-8" style={{ color: 'var(--text-muted)' }}>Drop pins on Map tab → Compute area</p>}
          </div>
        </div>
      )}

      {/* Trees tab */}
      {tab === 'trees' && (
        <div className="space-y-4">
          <div className="card p-4">
            <h3 className="font-medium text-sm mb-3" style={{ color: 'var(--text-primary)' }}>Add tree</h3>
            <form onSubmit={addTree} className="grid grid-cols-3 gap-2">
              <div><label className="label">Tree #</label><input className="input" type="number" value={treeForm.treeNumber} onChange={e => setTreeForm(f => ({ ...f, treeNumber: parseInt(e.target.value) }))} required /></div>
              <div><label className="label">Species</label><input className="input" value={treeForm.species} onChange={e => setTreeForm(f => ({ ...f, species: e.target.value }))} /></div>
              <div><label className="label">Condition</label><select className="input" value={treeForm.condition} onChange={e => setTreeForm(f => ({ ...f, condition: e.target.value }))}>{['Excellent','Good','Fair','Poor','Dead'].map(c => <option key={c} value={c}>{c}</option>)}</select></div>
              <div><label className="label">Latitude *</label><input className="input" value={treeForm.latitude} onChange={e => setTreeForm(f => ({ ...f, latitude: e.target.value }))} required /></div>
              <div><label className="label">Longitude *</label><input className="input" value={treeForm.longitude} onChange={e => setTreeForm(f => ({ ...f, longitude: e.target.value }))} required /></div>
              <div><label className="label">DBH (cm)</label><input className="input" value={treeForm.diameterCm} onChange={e => setTreeForm(f => ({ ...f, diameterCm: e.target.value }))} /></div>
              <div className="col-span-3 flex justify-end"><button type="submit" className="btn-primary"><Plus className="w-4 h-4" /> Add tree</button></div>
            </form>
          </div>
          <div className="card overflow-hidden">
            <table className="w-full"><thead style={{ background: 'var(--bg-elevated)', borderBottom: '1px solid var(--border)' }}>
              <tr>{['Tree#','Species','DBH','Height','Condition','Easting','Northing'].map(h => <th key={h} className="th">{h}</th>)}</tr>
            </thead><tbody>
              {detail.trees.length === 0 ? <tr><td colSpan={7} className="td text-center py-8" style={{ color: 'var(--text-muted)' }}>No trees yet</td></tr>
                : detail.trees.map((t, i) => (
                  <tr key={`tree-${String(t.id ?? i)}`} className="table-row">
                    <td className="td font-mono text-xs">{String(t.treeNumber ?? i + 1)}</td>
                    <td className="td">{String(t.species ?? '—')}</td>
                    <td className="td font-mono text-xs">{t.diameterCm ? Number(t.diameterCm).toFixed(1) : '—'}</td>
                    <td className="td font-mono text-xs">{t.heightM ? Number(t.heightM).toFixed(1) : '—'}</td>
                    <td className="td"><span className="badge badge-green text-xs">{String(t.condition ?? '—')}</span></td>
                    <td className="td font-mono text-xs">{t.easting ? Number(t.easting).toFixed(3) : '—'}</td>
                    <td className="td font-mono text-xs">{t.northing ? Number(t.northing).toFixed(3) : '—'}</td>
                  </tr>
                ))}
            </tbody></table>
          </div>
        </div>
      )}

      {/* Compute tab */}
      {tab === 'compute' && (
        <div className="space-y-4">
          {!comp ? (
            <div className="card p-12 text-center">
              <Play className="w-10 h-10 mx-auto mb-3 opacity-20" />
              <p className="font-medium mb-4" style={{ color: 'var(--text-primary)' }}>Drop ≥3 pins on the Map tab, then compute</p>
              <button onClick={compute} disabled={computing || mapPoints.length < 3} className="btn-primary"><Play className="w-4 h-4" />{computing ? 'Computing…' : 'Run computation'}</button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4">
              <div className="card p-5">
                <h3 className="font-medium text-sm mb-3" style={{ color: 'var(--text-primary)' }}>Area results</h3>
                {([['Square metres', `${Number(comp.areaSqm ?? 0).toFixed(4)} m²`],['Hectares', `${Number(comp.areaHectares ?? 0).toFixed(6)} ha`],['Acres', `${Number(comp.areaAcres ?? 0).toFixed(6)} ac`],['Perimeter', `${Number(comp.totalPerimeterM ?? 0).toFixed(3)} m`]] as [string,string][]).map(([l,v]) => (
                  <div key={l} className="flex justify-between py-1.5 border-b text-sm" style={{ borderColor: 'var(--border)' }}>
                    <span style={{ color: 'var(--text-muted)' }}>{l}</span>
                    <span className="font-mono font-medium" style={{ color: 'var(--text-primary)' }}>{v}</span>
                  </div>
                ))}
              </div>
              <div className="card p-5">
                <h3 className="font-medium text-sm mb-3" style={{ color: 'var(--text-primary)' }}>Closure check</h3>
                {([['Linear misclosure', `${Number(comp.linearMisclosureM ?? 0).toFixed(4)} m`],['Relative precision', String(comp.relativePrecision ?? '—')],['Adjustment method', String(comp.adjustmentMethod ?? '—')]] as [string,string][]).map(([l,v]) => (
                  <div key={l} className="flex justify-between py-1.5 border-b text-sm" style={{ borderColor: 'var(--border)' }}>
                    <span style={{ color: 'var(--text-muted)' }}>{l}</span>
                    <span className="font-mono text-xs font-medium" style={{ color: 'var(--text-primary)' }}>{v}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Report tab */}
      {tab === 'report' && (
        <div className="card p-6 text-center space-y-4">
          <FileText className="w-10 h-10 mx-auto" style={{ color: 'var(--accent-green)' }} />
          <h3 className="font-display font-medium text-lg" style={{ color: 'var(--text-primary)' }}>Generate survey documents</h3>
          <p className="text-sm max-w-md mx-auto" style={{ color: 'var(--text-muted)' }}>Both documents include a blank signature block for the licensed surveyor to complete manually.</p>
          <div className="flex gap-3 justify-center">
            <a href={surveyApi.planUrl(id)} target="_blank" rel="noopener noreferrer" className="btn-primary"><Download className="w-4 h-4" /> Survey plan</a>
            <a href={surveyApi.reportUrl(id)} target="_blank" rel="noopener noreferrer" className="btn-secondary"><Download className="w-4 h-4" /> Technical report</a>
          </div>
          {comp && <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs" style={{ background: 'var(--bg-elevated)', color: 'var(--accent-green)' }}><CheckCircle className="w-4 h-4" />{Number(comp.areaHectares ?? 0).toFixed(4)} ha · {String(comp.relativePrecision ?? '')}</div>}
        </div>
      )}
    </div>
  );
}
