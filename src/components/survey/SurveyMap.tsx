'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { MapPin, Trash2, Play, Square, RotateCcw, Navigation } from 'lucide-react';

interface BoundaryPoint {
  lat: number;
  lng: number;
  label: string;
  accuracy?: number;
}

interface SurveyMapProps {
  points: BoundaryPoint[];
  onAddPoint: (lat: number, lng: number, label: string) => void;
  onRemovePoint: (index: number) => void;
  onClearAll: () => void;
  centerLat?: number;
  centerLng?: number;
  mode: 'click' | 'walk';
  onModeChange: (mode: 'click' | 'walk') => void;
  isWalking: boolean;
  onStartWalk: () => void;
  onStopWalk: () => void;
}

// Computed area using Shoelace formula on lat/lng (approx in m²)
function computeAreaM2(pts: BoundaryPoint[]): number {
  if (pts.length < 3) return 0;
  const R = 6371000;
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    const xi = pts[i].lng * Math.PI / 180 * R * Math.cos(pts[i].lat * Math.PI / 180);
    const yi = pts[i].lat * Math.PI / 180 * R;
    const xj = pts[j].lng * Math.PI / 180 * R * Math.cos(pts[j].lat * Math.PI / 180);
    const yj = pts[j].lat * Math.PI / 180 * R;
    area += xi * yj - xj * yi;
  }
  return Math.abs(area) / 2;
}

function pointLabel(idx: number): string {
  // A-Z then AA, AB...
  if (idx < 26) return String.fromCharCode(65 + idx);
  return String.fromCharCode(65 + Math.floor(idx / 26) - 1) +
         String.fromCharCode(65 + (idx % 26));
}

export default function SurveyMap({
  points, onAddPoint, onRemovePoint, onClearAll,
  centerLat = 10.0, centerLng = 8.0,
  mode, onModeChange, isWalking, onStartWalk, onStopWalk,
}: SurveyMapProps) {
  const mapRef    = useRef<HTMLDivElement>(null);
  const leafletRef = useRef<typeof import('leaflet') | null>(null);
  const mapInstanceRef = useRef<import('leaflet').Map | null>(null);
  const markersRef = useRef<import('leaflet').Marker[]>([]);
  const polylineRef = useRef<import('leaflet').Polyline | null>(null);
  const polygonRef  = useRef<import('leaflet').Polygon | null>(null);
  const walkWatchRef = useRef<number | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [locating, setLocating] = useState(false);

  // ── Boot Leaflet (CDN — avoids SSR issues) ────────────────────────────────
  useEffect(() => {
    if (typeof window === 'undefined' || mapInstanceRef.current) return;

    // Inject Leaflet CSS
    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link');
      link.id  = 'leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }

    // Load Leaflet JS dynamically
    import('leaflet').then((L) => {
      leafletRef.current = L.default ?? L as unknown as typeof import('leaflet');
      const Lf = leafletRef.current;

      // Fix default icon paths broken by webpack
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delete (Lf.Icon.Default.prototype as any)._getIconUrl;
      Lf.Icon.Default.mergeOptions({
        iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        iconRetinaUrl:'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      });

      if (!mapRef.current || mapInstanceRef.current) return;

      const map = Lf.map(mapRef.current, { zoomControl: true, attributionControl: true });

      // Satellite tile layer (OpenStreetMap standard — no key needed)
      Lf.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        { attribution: 'Tiles &copy; Esri', maxZoom: 20 }
      ).addTo(map);

      // Labels overlay on top of satellite
      Lf.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        { opacity: 0.7, maxZoom: 20 }
      ).addTo(map);

      map.setView([centerLat, centerLng], 16);

      map.on('click', (e: import('leaflet').LeafletMouseEvent) => {
        if (mode !== 'click') return;
        const label = pointLabel(points.length);
        onAddPoint(e.latlng.lat, e.latlng.lng, label);
      });

      mapInstanceRef.current = map;
      setMapReady(true);
    });

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
      if (walkWatchRef.current !== null) {
        navigator.geolocation.clearWatch(walkWatchRef.current);
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Sync markers + polygon whenever points change ─────────────────────────
  useEffect(() => {
    if (!mapReady || !mapInstanceRef.current || !leafletRef.current) return;
    const Lf  = leafletRef.current;
    const map = mapInstanceRef.current;

    // Clear old markers
    markersRef.current.forEach(m => m.remove());
    markersRef.current = [];
    if (polylineRef.current) { polylineRef.current.remove(); polylineRef.current = null; }
    if (polygonRef.current)  { polygonRef.current.remove();  polygonRef.current  = null; }

    if (points.length === 0) return;

    const latLngs = points.map(p => [p.lat, p.lng] as [number, number]);

    // Numbered markers
    points.forEach((pt, idx) => {
      const icon = Lf.divIcon({
        className: '',
        html: `<div style="
          background:#2d6e2d;color:white;border-radius:50%;
          width:24px;height:24px;display:flex;align-items:center;
          justify-content:center;font-size:10px;font-weight:700;
          border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.4)">
          ${pt.label}
        </div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });

      const marker = Lf.marker([pt.lat, pt.lng], { icon })
        .addTo(map)
        .bindPopup(`
          <b>Point ${pt.label}</b><br>
          Lat: ${pt.lat.toFixed(8)}<br>
          Lng: ${pt.lng.toFixed(8)}<br>
          ${pt.accuracy ? `GPS accuracy: ±${pt.accuracy.toFixed(1)}m<br>` : ''}
          <button onclick="window.dispatchEvent(new CustomEvent('remove-survey-point',{detail:${idx}}))"
            style="margin-top:4px;padding:2px 8px;background:#ef4444;color:white;border:none;
                   border-radius:4px;cursor:pointer;font-size:11px">
            Remove
          </button>
        `);
      markersRef.current.push(marker);
    });

    // Draw boundary line / polygon
    if (points.length === 1) {
      polylineRef.current = Lf.polyline(latLngs, { color: '#4ade80', weight: 2.5 }).addTo(map);
    } else if (points.length === 2) {
      polylineRef.current = Lf.polyline(latLngs, { color: '#4ade80', weight: 2.5 }).addTo(map);
    } else {
      polygonRef.current = Lf.polygon(latLngs, {
        color: '#4ade80', weight: 2.5,
        fillColor: '#4ade80', fillOpacity: 0.12,
      }).addTo(map);
    }

    // Fit map to boundary
    if (points.length >= 2) {
      map.fitBounds(Lf.latLngBounds(latLngs), { padding: [40, 40] });
    }
  }, [points, mapReady]);

  // ── Listen for marker popup remove events ─────────────────────────────────
  useEffect(() => {
    const handler = (e: Event) => {
      onRemovePoint((e as CustomEvent).detail as number);
    };
    window.addEventListener('remove-survey-point', handler);
    return () => window.removeEventListener('remove-survey-point', handler);
  }, [onRemovePoint]);

  // ── Walk mode — continuous GPS tracking ───────────────────────────────────
  const startWalk = useCallback(() => {
    if (!navigator.geolocation) {
      alert('Geolocation is not available in this browser.');
      return;
    }
    onStartWalk();
    let lastLat = 0, lastLng = 0;

    walkWatchRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude: lat, longitude: lng, accuracy } = pos.coords;
        // Only record if moved more than 2 metres
        const dist = Math.sqrt(Math.pow((lat - lastLat) * 111320, 2) +
                               Math.pow((lng - lastLng) * 111320, 2));
        if (dist > 2 || (lastLat === 0 && lastLng === 0)) {
          lastLat = lat; lastLng = lng;
          const label = pointLabel(points.length);
          onAddPoint(lat, lng, label);

          // Centre map on current position
          if (mapInstanceRef.current) {
            mapInstanceRef.current.setView([lat, lng]);
          }
        }
      },
      (err) => { console.warn('GPS error:', err.message); },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }
    );
  }, [onAddPoint, onStartWalk, points.length]);

  const stopWalk = useCallback(() => {
    if (walkWatchRef.current !== null) {
      navigator.geolocation.clearWatch(walkWatchRef.current);
      walkWatchRef.current = null;
    }
    onStopWalk();
  }, [onStopWalk]);

  // ── Locate me button ──────────────────────────────────────────────────────
  const locateMe = useCallback(() => {
    if (!navigator.geolocation || !mapInstanceRef.current) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        mapInstanceRef.current!.setView([pos.coords.latitude, pos.coords.longitude], 18);
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, []);

  const areaSqm  = computeAreaM2(points);
  const areaHa   = areaSqm / 10000;
  const perimeter = points.length >= 2
    ? points.reduce((sum, pt, i) => {
        const next = points[(i + 1) % points.length];
        const dLat = (next.lat - pt.lat) * 111320;
        const dLng = (next.lng - pt.lng) * 111320 * Math.cos(pt.lat * Math.PI / 180);
        return sum + Math.sqrt(dLat * dLat + dLng * dLng);
      }, 0)
    : 0;

  return (
    <div className="space-y-3">
      {/* Mode + action toolbar */}
      <div className="card p-3 flex flex-wrap items-center gap-2">
        {/* Mode selector */}
        <div className="flex rounded-lg overflow-hidden border" style={{ borderColor: 'var(--border)' }}>
          <button
            onClick={() => { if (isWalking) stopWalk(); onModeChange('click'); }}
            className="px-3 py-1.5 text-xs font-medium transition-all"
            style={{
              background: mode === 'click' ? '#2d6e2d' : 'var(--bg-elevated)',
              color: mode === 'click' ? 'white' : 'var(--text-muted)',
            }}>
            📍 Click to drop pins
          </button>
          <button
            onClick={() => onModeChange('walk')}
            className="px-3 py-1.5 text-xs font-medium transition-all border-l"
            style={{
              background: mode === 'walk' ? '#2d6e2d' : 'var(--bg-elevated)',
              color: mode === 'walk' ? 'white' : 'var(--text-muted)',
              borderColor: 'var(--border)',
            }}>
            🚶 Walk boundary
          </button>
        </div>

        {/* Walk controls */}
        {mode === 'walk' && (
          isWalking ? (
            <button onClick={stopWalk}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium"
              style={{ background: '#ef4444', color: 'white' }}>
              <Square className="w-3.5 h-3.5" /> Stop recording
            </button>
          ) : (
            <button onClick={startWalk}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium"
              style={{ background: '#2d6e2d', color: 'white' }}>
              <Play className="w-3.5 h-3.5" /> Start walk
            </button>
          )
        )}

        {/* Locate me */}
        <button onClick={locateMe} disabled={locating}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border transition-all disabled:opacity-50"
          style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
          <Navigation className="w-3.5 h-3.5" />
          {locating ? 'Locating…' : 'Locate me'}
        </button>

        {/* Clear */}
        {points.length > 0 && (
          <button onClick={onClearAll}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border ml-auto"
            style={{ borderColor: 'var(--border)', color: '#ef4444' }}>
            <RotateCcw className="w-3.5 h-3.5" /> Clear all
          </button>
        )}
      </div>

      {/* Instructions */}
      <div className="rounded-lg px-3 py-2 text-xs" style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}>
        {mode === 'click'
          ? '📍 Click anywhere on the satellite map to drop a boundary pin. Click a pin on the map to remove it. Polygon draws automatically.'
          : isWalking
          ? '🟢 Recording — walk slowly around your farm boundary. GPS points are captured every 2 metres automatically.'
          : '🚶 Switch to Walk mode, press Start, then physically walk the perimeter of your farm. Your phone GPS records the boundary.'}
      </div>

      {/* Map container */}
      <div className="rounded-xl overflow-hidden border" style={{ borderColor: 'var(--border)' }}>
        <div ref={mapRef} style={{ height: '460px', width: '100%', background: '#1a2a1a' }} />
      </div>

      {/* Live stats bar */}
      {points.length > 0 && (
        <div className="card p-3 grid grid-cols-4 gap-3">
          {[
            { label: 'Points',    value: points.length.toString() },
            { label: 'Area',      value: areaSqm > 0 ? `${areaHa.toFixed(4)} ha` : '—' },
            { label: 'Area (m²)', value: areaSqm > 0 ? `${areaSqm.toFixed(1)} m²` : '—' },
            { label: 'Perimeter', value: perimeter > 0 ? `${perimeter.toFixed(1)} m` : '—' },
          ].map(({ label, value }) => (
            <div key={label} className="text-center">
              <div className="font-mono text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{value}</div>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Point list */}
      {points.length > 0 && (
        <div className="card overflow-hidden">
          <div className="px-4 py-2 border-b text-xs font-medium" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)', background: 'var(--bg-elevated)' }}>
            Captured points
          </div>
          <div className="divide-y max-h-48 overflow-y-auto" style={{ borderColor: 'var(--border)' }}>
            {points.map((pt, idx) => (
              <div key={`pt-list-${idx}`} className="flex items-center gap-3 px-4 py-2 text-xs hover:bg-[var(--bg-elevated)]">
                <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                  style={{ background: '#2d6e2d', color: 'white' }}>{pt.label}</div>
                <div className="flex-1 font-mono" style={{ color: 'var(--text-secondary)' }}>
                  {pt.lat.toFixed(8)}, {pt.lng.toFixed(8)}
                  {pt.accuracy && <span style={{ color: 'var(--text-muted)' }}> ±{pt.accuracy.toFixed(1)}m</span>}
                </div>
                <button onClick={() => onRemovePoint(idx)}
                  className="hover:text-red-400 transition-colors" style={{ color: 'var(--text-muted)' }}>
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
