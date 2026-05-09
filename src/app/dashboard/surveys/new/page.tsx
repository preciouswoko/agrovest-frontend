'use client';

import { useState, useEffect } from 'react';
import { surveyApi, farmsApi } from '@/lib/api';
import { useRouter } from 'next/navigation';
import { Ruler, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import toast from 'react-hot-toast';

const SURVEY_TYPES = ['Boundary', 'Topographic', 'Tree', 'Combined', 'Cadastral'];

interface Farm { id: string; name: string; state: string; cropType: string }

function normFarm(r: Record<string, unknown>, i: number): Farm {
  return {
    id:       String(r.id ?? `farm-${i}`),
    name:     String(r.name ?? `Farm ${i + 1}`),
    state:    String(r.state ?? ''),
    cropType: String(r.cropType ?? r.crop_type ?? ''),
  };
}

export default function NewSurveyPage() {
  const router = useRouter();
  const [farms,    setFarms]    = useState<Farm[]>([]);
  const [saving,   setSaving]   = useState(false);
  const [form, setForm] = useState({
    farmId: '', title: '', surveyType: 'Boundary',
    clientName: '', nearestLandmark: '', equipmentUsed: '',
    weatherConditions: '', description: '', fieldDate: '',
    isClosedTraverse: true, datum: 'WGS84',
  });

  useEffect(() => {
    farmsApi.list({ pageSize: 50 }).then(({ data }) => {
      if (data.success)
        setFarms((data.data.items as unknown as Record<string, unknown>[])
          .map((r, i) => normFarm(r, i)).filter(f => f.id));
    }).catch(() => {});
  }, []);

  const set = (k: string, v: string | boolean) =>
    setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return toast.error('Title is required');
    setSaving(true);
    try {
      const { data } = await surveyApi.create({
        ...form, farmId: form.farmId || null,
      });
      if (data.success) {
        toast.success('Survey job created');
        router.push(`/dashboard/surveys/${data.data.id}`);
      }
    } catch { toast.error('Failed to create survey'); }
    setSaving(false);
  };

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Link href="/dashboard/surveys" className="btn-ghost">
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="font-display text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>
            New survey job
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Fieldwork → Processing → Drafting → Reporting
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="card p-5 space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <Ruler className="w-4 h-4" style={{ color: 'var(--accent-green)' }} />
            <span className="font-medium text-sm" style={{ color: 'var(--text-primary)' }}>
              Survey details
            </span>
          </div>

          <div>
            <label className="label">Survey title *</label>
            <input className="input" value={form.title}
              onChange={e => set('title', e.target.value)}
              placeholder="e.g. Boundary Survey — Okafor North Farm" required />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Survey type</label>
              <select className="input" value={form.surveyType}
                onChange={e => set('surveyType', e.target.value)}>
                {SURVEY_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Datum</label>
              <select className="input" value={form.datum}
                onChange={e => set('datum', e.target.value)}>
                <option value="WGS84">WGS84 (GPS default)</option>
                <option value="Minna">Minna (Nigerian local)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="label">Farm / property</label>
            <select className="input" value={form.farmId}
              onChange={e => set('farmId', e.target.value)}>
              <option value="">Select farm (optional)</option>
              {farms.map((f, i) => (
                <option key={f.id || `farm-opt-${i}`} value={f.id}>
                  {f.name} — {f.state}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Client name</label>
            <input className="input" value={form.clientName}
              onChange={e => set('clientName', e.target.value)}
              placeholder="Landowner or commissioning client" />
          </div>

          <div>
            <label className="label">Field date</label>
            <input className="input" type="date" value={form.fieldDate}
              onChange={e => set('fieldDate', e.target.value)} />
          </div>
        </div>

        <div className="card p-5 space-y-4">
          <span className="font-medium text-sm" style={{ color: 'var(--text-primary)' }}>
            Location & equipment
          </span>

          <div>
            <label className="label">Nearest landmark</label>
            <input className="input" value={form.nearestLandmark}
              onChange={e => set('nearestLandmark', e.target.value)}
              placeholder="e.g. 2km NW of Kumbotso Market, Kano" />
          </div>

          <div>
            <label className="label">Equipment used</label>
            <input className="input" value={form.equipmentUsed}
              onChange={e => set('equipmentUsed', e.target.value)}
              placeholder="e.g. Garmin eTrex 32x, iPhone 14 Pro GPS" />
          </div>

          <div>
            <label className="label">Weather conditions</label>
            <input className="input" value={form.weatherConditions}
              onChange={e => set('weatherConditions', e.target.value)}
              placeholder="e.g. Clear, 28°C, light breeze" />
          </div>

          <div>
            <label className="label">Notes / description</label>
            <textarea className="input min-h-[72px]" value={form.description}
              onChange={e => set('description', e.target.value)}
              placeholder="General field notes, access instructions, etc." />
          </div>

          <div className="flex items-center gap-3">
            <input type="checkbox" id="closed" checked={form.isClosedTraverse}
              onChange={e => set('isClosedTraverse', e.target.checked)}
              className="rounded" />
            <label htmlFor="closed" className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              Closed traverse (last point returns to first — enables closure error check)
            </label>
          </div>
        </div>

        <div className="flex gap-3">
          <button type="submit" disabled={saving} className="btn-primary flex-1 justify-center py-2.5">
            {saving ? 'Creating…' : 'Create survey job →'}
          </button>
          <Link href="/dashboard/surveys" className="btn-secondary py-2.5 px-4">Cancel</Link>
        </div>
      </form>
    </div>
  );
}
