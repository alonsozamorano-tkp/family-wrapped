'use client';

import { useState } from 'react';
import { Badge, Button, Card, cn, ErrorBox, Loading } from '@/components/ui';
import { api, useApi } from '@/lib/client';
import { timeAgo } from '@/lib/format';

interface Row {
  id: number;
  at: string;
  source: 'server' | 'client';
  level: 'error' | 'slow' | 'info';
  method: string;
  path: string;
  status: number | null;
  ms: number | null;
  memberName: string | null;
  message: string;
  detail: string;
  userAgent: string;
}
interface Data {
  rows: Row[];
  summary: { errors24h: number; slow24h: number; avgMs24h: number | null };
}

const FILTERS = [
  { key: '', label: 'Todo' },
  { key: 'level=error', label: 'Errores' },
  { key: 'level=slow', label: 'Lentas' },
  { key: 'level=info', label: 'Pasos de la fiesta' },
  { key: 'source=client', label: 'Vistas desde celulares' },
  { key: 'source=server', label: 'Del servidor' },
];

function device(ua: string) {
  if (/iPhone|iPad/.test(ua)) return 'iPhone';
  if (/Android/.test(ua)) return 'Android';
  if (/Windows/.test(ua)) return 'Windows';
  if (/Macintosh/.test(ua)) return 'Mac';
  return ua ? 'Otro' : '';
}

export default function AdminLogs() {
  const [filter, setFilter] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const { data, error, reload } = useApi<Data>(`/api/admin/logs${filter ? `?${filter}` : ''}`, {
    loginPath: '/admin/login',
    refresh: 10000,
  });

  async function clear() {
    if (!confirm('¿Borrar todo el registro?')) return;
    await api('/api/admin/logs', { method: 'DELETE' });
    void reload();
  }

  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const s = data.summary;

  return (
    <main className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black">Registro</h1>
          <p className="text-sm text-white/60">
            Peticiones que fallaron o tardaron. Se actualiza solo cada 10 s. Lo que ven los celulares también llega aquí.
          </p>
        </div>
        <Button variant="danger" size="sm" onClick={clear}>
          Borrar registro
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Card>
          <p className="text-xs text-white/50">Errores (24 h)</p>
          <p className={cn('text-3xl font-black', s.errors24h ? 'text-[#F037A5]' : 'text-[#1ED760]')}>{s.errors24h}</p>
        </Card>
        <Card>
          <p className="text-xs text-white/50">Lentas (24 h)</p>
          <p className="text-3xl font-black text-[#CDF564]">{s.slow24h}</p>
        </Card>
        <Card>
          <p className="text-xs text-white/50">Tiempo promedio registrado</p>
          <p className="text-3xl font-black">{s.avgMs24h != null ? `${(s.avgMs24h / 1000).toFixed(1)} s` : '—'}</p>
        </Card>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Button key={f.key} size="sm" variant={filter === f.key ? 'selected' : 'secondary'} onClick={() => setFilter(f.key)}>
            {f.label}
          </Button>
        ))}
      </div>

      {data.rows.length === 0 ? (
        <p className="py-10 text-center text-white/50">Nada por aquí. Todo anda bien.</p>
      ) : (
        <ul className="space-y-2">
          {data.rows.map((r) => (
            <li key={r.id}>
              <button onClick={() => setOpen(open === r.id ? null : r.id)} className="w-full rounded-[14px] bg-[#121212] px-4 py-3 text-left">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Badge tone={r.level === 'error' ? 'red' : r.level === 'info' ? 'blue' : 'amber'}>{r.level === 'error' ? 'Error' : r.level === 'info' ? 'Paso' : 'Lenta'}</Badge>
                  <Badge>{r.source === 'client' ? 'Celular' : 'Servidor'}</Badge>
                  <span className="font-mono text-xs text-white/70">
                    {r.method} {r.path}
                  </span>
                  {r.status != null && <span className="text-xs text-white/50">{r.status}</span>}
                  {r.ms != null && <span className="text-xs font-bold text-white/80">{(r.ms / 1000).toFixed(1)} s</span>}
                  <span className="ml-auto text-xs text-white/40">{timeAgo(r.at)}</span>
                </div>
                <p className="mt-1 text-sm text-white/85">{r.message}</p>
                <p className="mt-0.5 text-xs text-white/40">
                  {[r.memberName, device(r.userAgent), new Date(r.at).toLocaleString('es-CL')].filter(Boolean).join(' · ')}
                </p>
                {open === r.id && r.detail && (
                  <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-black p-3 text-[11px] text-white/60">{r.detail}</pre>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
