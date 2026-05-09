import { ReactNode } from 'react';
import clsx from 'clsx';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: ReactNode;
  trend?: { value: number; label: string };
  accent?: 'green' | 'gold' | 'red' | 'blue';
  loading?: boolean;
}

const accentMap = {
  green: { bg: 'rgba(45,110,45,0.15)', color: '#4ade80', border: 'rgba(45,110,45,0.3)' },
  gold:  { bg: 'rgba(202,138,4,0.15)', color: '#eab308', border: 'rgba(202,138,4,0.3)' },
  red:   { bg: 'rgba(220,38,38,0.15)', color: '#f87171', border: 'rgba(220,38,38,0.3)' },
  blue:  { bg: 'rgba(59,130,246,0.15)', color: '#60a5fa', border: 'rgba(59,130,246,0.3)' },
};

export default function StatCard({ title, value, subtitle, icon, trend, accent = 'green', loading }: StatCardProps) {
  const a = accentMap[accent];

  if (loading) {
    return (
      <div className="card p-5">
        <div className="skeleton h-4 w-24 mb-3 rounded" />
        <div className="skeleton h-8 w-32 mb-2 rounded" />
        <div className="skeleton h-3 w-20 rounded" />
      </div>
    );
  }

  return (
    <div className="card p-5">
      <div className="flex items-start justify-between mb-3">
        <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
          {title}
        </p>
        {icon && (
          <div className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{ background: a.bg, border: `1px solid ${a.border}` }}>
            <span style={{ color: a.color }}>{icon}</span>
          </div>
        )}
      </div>

      <div className="mb-1">
        <span className="font-display text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>
          {value}
        </span>
      </div>

      <div className="flex items-center gap-2">
        {trend && (
          <span className={clsx('text-xs font-medium', trend.value >= 0 ? 'text-green-400' : 'text-red-400')}>
            {trend.value >= 0 ? '↑' : '↓'} {Math.abs(trend.value)}%
          </span>
        )}
        {subtitle && (
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{subtitle}</span>
        )}
      </div>
    </div>
  );
}
