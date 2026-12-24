'use client';

import { useState } from 'react';
import type { MemberAdmin, MemberProgress } from '@fw/shared';
import Link from 'next/link';
import { Avatar } from '@/components/Avatar';
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, Notice } from '@/components/ui';
import { api, useApi } from '@/lib/client';

/** Barra de progreso de un integrante, con el detalle de qué le falta. */
function ProgressBar({ p }: { p: MemberProgress | undefined }) {
  if (!p) return <div className="h-2 w-full animate-pulse rounded-full bg-white/10" />;
  const pct = Math.max(0, Math.min(100, p.completion));
  const color = pct >= 80 ? '#1ED760' : pct >= 40 ? '#F5B531' : '#F037A5';
  return (
    <div className="w-full space-y-1">
      <div className="flex items-center gap-3">
        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: color }} />
        </div>
        <span className="w-11 text-right text-sm font-black" style={{ color }}>
          {pct}%
        </span>
      </div>
      <p className="text-xs text-white/50">
        Votó {p.voted}/{p.votable} · Apostó {p.bets}/{p.bettable} · Datos {p.answered}/{p.questions}
      </p>
    </div>
  );
}

function MemberRow({ m, onChange, progress }: { m: MemberAdmin; onChange: () => void; progress?: MemberProgress }) {
  const [name, setName] = useState(m.name);
  const [emoji, setEmoji] = useState(m.emoji);
  const [color, setColor] = useState(m.color);
  const [sortOrder, setSortOrder] = useState(m.sortOrder);
  const dirty = name !== m.name || emoji !== m.emoji || color !== m.color || sortOrder !== m.sortOrder;

  async function save() {
    try {
      await api(`/api/admin/members/${m.id}`, { method: 'PATCH', body: { name, emoji, color, sortOrder } });
      onChange();
    } catch (e) {
      alert((e as Error).message);
    }
  }
  async function resetPin() {
    if (!confirm(`¿Cerrar la sesión de ${m.name} en todos sus celulares? Tendrá que volver a tocar su foto para entrar.`)) return;
    await api(`/api/admin/members/${m.id}/reset-pin`, { method: 'POST' });
    onChange();
  }
  async function remove() {
    if (!confirm(`¿Borrar a ${m.name}? Se borran también sus votos, nominaciones y comentarios.`)) return;
    await api(`/api/admin/members/${m.id}`, { method: 'DELETE' });
    onChange();
  }

  return (
    <Card className="flex flex-wrap items-center gap-2">
      <Link href={`/admin/integrantes/${m.id}`} className="relative" title="Editar ficha y fotos">
        <Avatar emoji={m.emoji} color={m.color} photo={m.photoUrl} size={44} />
        <span className="absolute -bottom-1 -right-1 rounded-md bg-black px-1 text-[10px] font-black text-white/80">{m.photoCount}</span>
      </Link>
      <Input value={emoji} onChange={(e) => setEmoji(e.target.value)} className="w-16 px-2 text-center" maxLength={16} />
      <Input value={name} onChange={(e) => setName(e.target.value)} className="min-w-32 flex-1" maxLength={40} />
      <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-11 w-11 rounded-lg bg-transparent" />
      <Input type="number" value={sortOrder} onChange={(e) => setSortOrder(Number(e.target.value) || 0)} className="w-20" title="Orden" />
      {m.hasPin ? <Badge tone="green">Ya entró</Badge> : <Badge tone="amber">No ha entrado</Badge>}
      <Button size="sm" disabled={!dirty} onClick={save}>
        Guardar
      </Button>
      <Link href={`/admin/integrantes/${m.id}`} className="fw-b-secondary rounded-[10px] px-3 py-1.5 text-xs font-extrabold">
        Ficha y fotos
      </Link>
      {m.hasPin && (
        <Button size="sm" variant="secondary" onClick={resetPin}>
          Cerrar sesión
        </Button>
      )}
      <Button size="sm" variant="danger" onClick={remove}>
        Borrar
      </Button>
      <div className="basis-full pt-1">
        <ProgressBar p={progress} />
      </div>
    </Card>
  );
}

export default function AdminMembers() {
  const { data, error, reload } = useApi<MemberAdmin[]>('/api/admin/members', { loginPath: '/admin/login' });
  // El progreso se refresca solo (cada 10 s): si agregas premios o preguntas, las barras se ajustan
  const { data: progress, setData: setProgress } = useApi<MemberProgress[]>('/api/admin/members/progress', { refresh: 10000, loginPath: '/admin/login' });
  const [recomputing, setRecomputing] = useState(false);
  async function recompute() {
    setRecomputing(true);
    try {
      setProgress(await api<MemberProgress[]>('/api/admin/members/progress', { method: 'POST' }));
    } finally {
      setRecomputing(false);
    }
  }
  const byId = new Map((progress ?? []).map((p) => [p.memberId, p]));
  const avg = progress?.length ? Math.round(progress.reduce((a, p) => a + p.completion, 0) / progress.length) : null;
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('🙂');
  const [color, setColor] = useState('#1ED760');
  const [msg, setMsg] = useState<string | null>(null);

  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  async function add() {
    try {
      await api('/api/admin/members', { body: { name, emoji, color, sortOrder: data!.length + 1 } });
      setName('');
      setMsg(null);
      await reload();
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  return (
    <main className="space-y-6">
      <h1 className="text-3xl font-black">Integrantes ({data.length})</h1>
      <p className="text-sm text-white/60">
        Para entrar, cada uno toca su foto y confirma “¿De verdad eres…?” (sin PIN). Su sesión queda abierta hasta que la cierre. Si alguien
        entró con el perfil equivocado, ciérrale la sesión aquí. Toca la foto o “Ficha y fotos” para editar sus fotos, respuestas y música.
      </p>

      <Card className="flex flex-wrap items-end gap-2">
        <Field label="Emoji">
          <Input value={emoji} onChange={(e) => setEmoji(e.target.value)} className="w-16 px-2 text-center" />
        </Field>
        <Field label="Nombre">
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
        </Field>
        <Field label="Color">
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-12 w-12 rounded-lg bg-transparent" />
        </Field>
        <Button onClick={add} disabled={!name.trim()}>
          + Agregar
        </Button>
      </Card>
      {msg && <Notice tone="red">{msg}</Notice>}

      {avg !== null && (
        <Card className="space-y-2">
          <div className="flex items-baseline justify-between">
            <p className="font-black">Progreso de la familia</p>
            <span className="flex items-center gap-3">
              <Button size="sm" variant="secondary" disabled={recomputing} onClick={recompute}>
                {recomputing ? 'Recalculando…' : '↻ Recalcular'}
              </Button>
              <p className="text-2xl font-black text-[#1ED760]">{avg}%</p>
            </span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-[#1ED760] transition-all duration-700" style={{ width: `${avg}%` }} />
          </div>
          <p className="text-xs text-white/50">
            Promedio de votar, apostar y completar datos. Se actualiza solo; si agregas premios con candidatos o preguntas, los porcentajes bajan hasta que
            los completen.
          </p>
        </Card>
      )}

      <div className="space-y-2">
        {data.map((m) => (
          <MemberRow key={`${m.id}-${m.name}-${m.emoji}-${m.color}-${m.sortOrder}-${m.hasPin}-${m.photoUrl}-${m.photoCount}`} m={m} onChange={reload} progress={byId.get(m.id)} />
        ))}
      </div>
    </main>
  );
}
