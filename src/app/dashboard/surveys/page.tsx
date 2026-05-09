'use client';

import { useEffect, useState, useCallback } from 'react';
import { surveyApi, formatDate } from '@/lib/api';
import Link from 'next/link';
import { MapPin, Plus, RefreshCw, Ruler, CheckCircle, Clock, FileText } from 'lucide-react';
import toast from 'react-hot-toast';

const STAGES = ['Fieldwork', 'Processing', 'Drafting', 'Reporting', 'Complete'] as const;
const STAGE_COLORS: Record<string, string> = {
  Fieldwork:  '#60a5fa',
  Processing: '#eab308',
  Drafting:   '#a78bfa',
  Reporting:  '#f97316',
  Complete:   '#4ade80',
  Cancelled:  '#6b7280',
};

interface SurveyJob {
  id: string; title: string; surveyType: string; status: string;
  farmName: string; farmState: string; farmLga: string;
  agentName: string; pointCount: number; treeCount: number;
  areaHectares?: number; relativePrecision?: string;
  fieldDate?: string; createdAt: string;
}

function normaliseSurvey(r: Record<string, unknown>, i: number): SurveyJob {
  const job = (r.job ?? r) as Record<string, unknown>;
  return {
    id:               String(job.id                                         ?? `survey-${i}`),
    title:            String(job.title                                      ?? 'Untitled'),
    surveyType:       String(job.surveyType ?? job.survey_type              ?? 'Boundary'),
    status:           String(job.status                                     ?? 'Fieldwork'),
    farmName:         String(job.farmName   ?? job.farm_name                ?? '—'),
    farmState:        String(job.farmState  ?? job.farm_state               ?? ''),
    farmLga:          String(job.farmLga    ?? job.farm_lga                 ?? ''),
    agentName:        String(job.agentName  ?? job.agent_name               ?? ''),
    pointCount:       Number(job.pointCount ?? job.point_count              ?? 0),
    treeCount:        Number(job.treeCount  ?? job.tree_count               ?? 0),
    areaHectares:     job.areaHectares ?? job.area_hectares
                        ? Number(job.areaHectares ?? job.area_hectares) : undefined,
    relativePrecision: job.relativePrecision as string | undefined,
    fieldDate:        job.fieldDate as string | undefined,
    createdAt:        String(job.createdAt  ?? job.created_at               ?? ''),
  };
}

function PipelineBar({ status }: { status: string }) {
  const idx = STAGES.indexOf(status as typeof STAGES[number]);
  return (
    <div className="flex items-center gap-0.5 mt-2">
      {STAGES.map((stage, i) => (
        <div key={stage} className="flex items-center gap-0.5">
          <div className="h-1.5 w-8 rounded-full transition-all"
            style={{ background: i <= idx ? STAGE_COLORS[stage] : 'var(--bg-elevated)' }} />
        </div>
      ))}
      <span className="text-xs ml-2" style={{ color: STAGE_COLORS[status] ?? 'var(--text-muted)' }}>
        {status}
      </span>
    </div>
  );
}

export default function SurveysPage() {
  const [surveys, setSurveys] = useState<SurveyJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await surveyApi.list({
        status: statusFilter !== 'All' ? statusFilter : undefined,
        pageSize: 50,
      });
      if (data.success) {
        const raw = data.data as unknown as Record<string, unknown>[];
        setSurveys(raw.map((r, i) => normaliseSurvey(r, i))
          .filter((s, i, arr) => arr.findIndex(x => x.id === s.id) === i));
      }
    } catch { toast.error('Failed to load surveys'); }
    setLoading(false);
  }, [statusFilter]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>
            Land Surveys
          </h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {surveys.length} survey{surveys.length !== 1 ? 's' : ''} · Fieldwork → Processing → Drafting → Reporting
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="btn-ghost"><RefreshCw className="w-4 h-4" /></button>
          <Link href="/dashboard/surveys/new" className="btn-primary">
            <Plus className="w-4 h-4" /> New survey
          </Link>
        </div>
      </div>

      {/* Stage filter */}
      <div className="card p-3 flex gap-2 flex-wrap">
        {['All', ...STAGES].map(s => (
          <button key={s} onClick={() => setStatusFilter(s)}
            className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
            style={{
              background: statusFilter === s
                ? (STAGE_COLORS[s] ?? 'var(--forest)')
                : 'var(--bg-elevated)',
              color: statusFilter === s ? 'white' : 'var(--text-muted)',
              border: '1px solid transparent',
            }}>
            {s}
          </button>
        ))}
      </div>

      {/* Survey grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array(6).fill(0).map((_, i) => (
            <div key={`sk-${i}`} className="card p-5 space-y-3">
              <div className="skeleton h-5 w-3/4 rounded" />
              <div className="skeleton h-3 w-1/2 rounded" />
              <div className="skeleton h-2 w-full rounded" />
            </div>
          ))}
        </div>
      ) : surveys.length === 0 ? (
        <div className="card p-16 text-center">
          <Ruler className="w-10 h-10 mx-auto mb-3 opacity-20" />
          <p className="font-display font-medium mb-1" style={{ color: 'var(--text-primary)' }}>
            No surveys yet
          </p>
          <p className="text-sm mb-4" style={{ color: 'var(--text-muted)' }}>
            Create your first survey to start capturing boundary data
          </p>
          <Link href="/dashboard/surveys/new" className="btn-primary inline-flex">
            <Plus className="w-4 h-4" /> New survey
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {surveys.map((s, idx) => {
            const key = s.id || `survey-${idx}`;
            return (
              <Link key={key} href={`/dashboard/surveys/${s.id}`}>
                <div className="card p-5 hover:border-[var(--border-light)] transition-all cursor-pointer h-full">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1 min-w-0 mr-2">
                      <h3 className="font-display font-semibold text-sm leading-tight truncate"
                        style={{ color: 'var(--text-primary)' }}>{s.title}</h3>
                      <div className="flex items-center gap-1 text-xs mt-0.5"
                        style={{ color: 'var(--text-muted)' }}>
                        <MapPin className="w-3 h-3" />
                        {s.farmName}{s.farmState ? `, ${s.farmState}` : ''}
                      </div>
                    </div>
                    <span className="badge badge-blue flex-shrink-0 text-xs">{s.surveyType}</span>
                  </div>

                  <PipelineBar status={s.status} />

                  <div className="grid grid-cols-3 gap-2 mt-3 mb-1">
                    {[
                      { icon: <MapPin className="w-3 h-3" />,    label: 'Points',  val: s.pointCount },
                      { icon: <Ruler className="w-3 h-3" />,     label: 'Trees',   val: s.treeCount },
                      { icon: <FileText className="w-3 h-3" />,  label: 'Area',
                        val: s.areaHectares ? `${s.areaHectares.toFixed(2)} ha` : '—' },
                    ].map(({ icon, label, val }) => (
                      <div key={label} className="rounded p-1.5 text-center"
                        style={{ background: 'var(--bg-elevated)' }}>
                        <div className="flex items-center justify-center mb-0.5"
                          style={{ color: 'var(--text-muted)' }}>{icon}</div>
                        <div className="font-mono text-xs font-medium"
                          style={{ color: 'var(--text-primary)' }}>{val}</div>
                        <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{label}</div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between mt-2 pt-2 border-t"
                    style={{ borderColor: 'var(--border)' }}>
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {s.fieldDate ? formatDate(s.fieldDate) : s.createdAt ? formatDate(s.createdAt) : '—'}
                    </span>
                    {s.relativePrecision && (
                      <span className="badge badge-green text-xs">{s.relativePrecision}</span>
                    )}
                    {s.status === 'Complete' && (
                      <CheckCircle className="w-4 h-4 text-green-400" />
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
