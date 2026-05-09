'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { alertsApi, formatRelative } from '@/lib/api';
import type { Alert } from '@/types';
import { Bell, AlertTriangle, Info, CheckCircle, BellOff, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import * as signalR from '@microsoft/signalr';

const SEVERITIES = ['All', 'Critical', 'High', 'Medium', 'Low'];

// Normalise alert — handle snake_case from API and guarantee non-empty id
function normaliseAlert(r: Record<string, unknown>, idx: number): Alert {
  return {
    id:        String(r.id                                          ?? `alert-${idx}`),
    farmId:    String(r.farmId    ?? r.farm_id                     ?? ''),
    farmName:  String(r.farmName  ?? r.farm_name                   ?? '—'),
    userId:    String(r.userId    ?? r.farmer_id  ?? r.user_id     ?? ''),
    type:      String(r.type                                       ?? 'WeatherAlert') as Alert['type'],
    severity:  String(r.severity                                   ?? 'Low')         as Alert['severity'],
    title:     String(r.title                                      ?? 'Alert'),
    message:   String(r.message                                    ?? ''),
    isRead:    Boolean(r.isRead   ?? r.is_read                     ?? false),
    createdAt: String(r.createdAt ?? r.created_at                  ?? new Date().toISOString()),
  };
}

function SeverityIcon({ s }: { s: Alert['severity'] }) {
  if (s === 'Critical') return <AlertTriangle className="w-4 h-4 text-red-400" />;
  if (s === 'High')     return <AlertTriangle className="w-4 h-4 text-orange-400" />;
  if (s === 'Medium')   return <Bell          className="w-4 h-4 text-yellow-400" />;
  return                       <Info          className="w-4 h-4 text-blue-400" />;
}

function severityBadge(s: Alert['severity']) {
  const map: Record<string, string> = {
    Critical: 'badge-red', High: 'badge-red', Medium: 'badge-yellow', Low: 'badge-blue',
  };
  return <span className={`badge ${map[s] ?? 'badge-gray'}`}>{s}</span>;
}

export default function AlertsPage() {
  const [alerts,        setAlerts]        = useState<Alert[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [isReadFilter,  setIsReadFilter]  = useState<'all' | 'unread' | 'read'>('all');
  const [severityFilter,setSeverityFilter]= useState('All');
  const [connected,     setConnected]     = useState(false);
  const hubRef = useRef<signalR.HubConnection | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await alertsApi.list({
        isRead:   isReadFilter === 'all'   ? undefined : isReadFilter === 'read',
        severity: severityFilter !== 'All' ? severityFilter : undefined,
      });
      if (data.success) {
        const raw = data.data as unknown as Record<string, unknown>[];
        const normalised = raw
          .map((r, i) => normaliseAlert(r, i))
          // Deduplicate — if two rows produce the same id, keep first
          .filter((a, i, arr) => arr.findIndex(x => x.id === a.id) === i);
        setAlerts(normalised);
      }
    } catch { toast.error('Failed to load alerts'); }
    setLoading(false);
  }, [isReadFilter, severityFilter]);

  useEffect(() => { load(); }, [load]);

  // SignalR real-time connection
  useEffect(() => {
    const token = localStorage.getItem('agrovest_token');
    if (!token) return; // not logged in, skip connection

    const SIGNALR_URL = process.env.NEXT_PUBLIC_SIGNALR_URL || 'http://localhost:5000';
    let mounted = true; // guard against unmount-during-start race

    const hub = new signalR.HubConnectionBuilder()
      .withUrl(`${SIGNALR_URL}/hubs/alerts`, {
        accessTokenFactory: () => token,
        skipNegotiation: true,
        transport: signalR.HttpTransportType.WebSockets,
      })
      .withAutomaticReconnect([0, 2000, 5000, 10000]) // controlled retry delays
      .configureLogging(signalR.LogLevel.None) // suppress all SignalR console noise
      .build();

    hub.on('ReceiveAlert', (raw: Record<string, unknown>) => {
      if (!mounted) return;
      const alert = normaliseAlert(raw, Date.now());
      toast.custom(() => (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg"
          style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}>
          <AlertTriangle className="w-4 h-4 text-yellow-400" />
          <div>
            <div className="text-sm font-medium">{alert.title}</div>
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{alert.farmName}</div>
          </div>
        </div>
      ));
      setAlerts(prev => {
        if (prev.some(a => a.id === alert.id)) return prev;
        return [alert, ...prev];
      });
    });

    hub.onclose(() => { if (mounted) setConnected(false); });
    hub.onreconnected(() => { if (mounted) setConnected(true); });

    hubRef.current = hub;

    // Start — ignore the "stopped before start" error on unmount
    hub.start()
      .then(() => { if (mounted) setConnected(true); })
      .catch(() => { if (mounted) setConnected(false); }); // backend not running = silent fail

    return () => {
      mounted = false;
      // Stop without throwing — connection may not have started yet
      hub.stop().catch(() => {});
    };
  }, []);

  const markRead = async (id: string) => {
    try {
      await alertsApi.markRead(id);
      setAlerts(prev => prev.map(a => a.id === id ? { ...a, isRead: true } : a));
    } catch { toast.error('Failed to mark as read'); }
  };

  const markAllRead = async () => {
    try {
      await alertsApi.markAllRead();
      setAlerts(prev => prev.map(a => ({ ...a, isRead: true })));
      toast.success('All alerts marked as read');
    } catch { toast.error('Failed'); }
  };

  const unreadCount = alerts.filter(a => !a.isRead).length;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>
            Alerts
          </h1>
          <p className="text-sm mt-0.5 flex items-center gap-2" style={{ color: 'var(--text-muted)' }}>
            {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
            <span className="flex items-center gap-1">
              <span className={clsx('w-1.5 h-1.5 rounded-full',
                connected ? 'bg-green-400 animate-pulse' : 'bg-gray-600')} />
              <span className="text-xs">{connected ? 'Live' : 'Offline'}</span>
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button onClick={markAllRead} className="btn-secondary text-xs py-1.5 px-3">
              <CheckCircle className="w-3.5 h-3.5" /> Mark all read
            </button>
          )}
          <button onClick={load} className="btn-ghost">
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-3">
        <div className="flex gap-1">
          {(['all', 'unread', 'read'] as const).map(f => (
            <button key={f} onClick={() => setIsReadFilter(f)}
              className={clsx('btn-ghost text-xs capitalize',
                isReadFilter === f && 'bg-[var(--bg-elevated)] text-[var(--text-primary)]')}>
              {f}
            </button>
          ))}
        </div>
        <select className="input w-auto text-xs"
          value={severityFilter} onChange={e => setSeverityFilter(e.target.value)}>
          {SEVERITIES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {/* Alert list */}
      <div className="space-y-2">
        {loading ? (
          Array(6).fill(0).map((_, i) => (
            <div key={`skeleton-${i}`} className="card p-4 flex items-start gap-3">
              <div className="skeleton w-8 h-8 rounded-lg" />
              <div className="flex-1 space-y-2">
                <div className="skeleton h-4 w-48 rounded" />
                <div className="skeleton h-3 w-64 rounded" />
              </div>
            </div>
          ))
        ) : alerts.length === 0 ? (
          <div className="card p-12 text-center">
            <BellOff className="w-10 h-10 mx-auto mb-3 opacity-20" />
            <p className="font-medium" style={{ color: 'var(--text-secondary)' }}>No alerts found</p>
            <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
              All farms are healthy and loans are on track
            </p>
          </div>
        ) : alerts.map((alert, idx) => {
          // Triple-fallback key: id → title+idx → pure index
          const key = alert.id || `${alert.title}-${idx}` || `alert-${idx}`;
          return (
            <div key={key}
              className={clsx(
                'card p-4 flex items-start gap-3 transition-opacity duration-200',
                alert.isRead && 'opacity-60'
              )}>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{
                  background: alert.severity === 'Critical' || alert.severity === 'High'
                    ? 'rgba(239,68,68,0.1)' : 'rgba(234,179,8,0.1)',
                  border: `1px solid ${alert.severity === 'Critical' || alert.severity === 'High'
                    ? 'rgba(239,68,68,0.3)' : 'rgba(234,179,8,0.3)'}`,
                }}>
                <SeverityIcon s={alert.severity} />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-medium text-sm" style={{ color: 'var(--text-primary)' }}>
                      {alert.title}
                    </span>
                    {!alert.isRead && (
                      <span className="ml-2 inline-block w-1.5 h-1.5 rounded-full bg-green-400 align-middle" />
                    )}
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {severityBadge(alert.severity)}
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {formatRelative(alert.createdAt)}
                    </span>
                  </div>
                </div>
                <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
                  {alert.message}
                </p>
                <div className="flex items-center gap-3 mt-2">
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {alert.farmName}
                  </span>
                  <span className="badge badge-gray text-xs">{alert.type}</span>
                  {!alert.isRead && (
                    <button onClick={() => markRead(alert.id)}
                      className="text-xs ml-auto hover:underline"
                      style={{ color: 'var(--accent-green)' }}>
                      Mark as read
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
