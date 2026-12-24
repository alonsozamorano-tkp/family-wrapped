'use client';

import { useEffect, useRef, useState } from 'react';
import type { MemberPublic, PartyScreen } from '@fw/shared';
import { api, useApi } from '@/lib/client';
import { Button, Card, Field, Notice, Select, Toggle } from '../ui';

interface AutoData {
  unlocked: boolean;
  test: { active: boolean; memberIds: number[] };
  pendingTrophies: number;
  screen: PartyScreen;
  label: string;
  canFinish?: boolean;
  settings: { gameEvery: number; include: 'all' | 'categories' | 'questions' | 'demo'; leaderboardAfterGame: boolean; timeline: 'middle' | 'after_intro' | 'off' };
}

/**
 * Modo automático: abrir la fiesta y avanzar con un solo botón (o con la barra espaciadora,
 * la flecha → o el control de presentaciones). La app elige premios al azar e intercala juegos.
 */
export function AutoPilot({ onChanged }: { onChanged: () => void }) {
  const { data, reload } = useApi<AutoData>('/api/admin/auto', { loginPath: '/admin/login', refresh: 2500 });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const people = useApi<MemberPublic[]>('/api/members');
  const [tester, setTester] = useState<number | null>(null);
  const busyRef = useRef(false);

  async function run(action: 'start' | 'next' | 'back' | 'test' | 'endTest' | 'trophies' | 'finish') {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setMsg(null);
    try {
      const r = await api<{ needsAi: boolean }>('/api/admin/auto', { body: { action, memberIds: tester ? [tester] : [] } });
      if (action === 'test') setMsg({ text: 'Prueba iniciada: entra a la app con tu usuario y ve a la sala (el inicio te lleva solo).', ok: true });
      if (action === 'endTest') setMsg({ text: 'Prueba terminada: se deshicieron revelaciones, juegos y sorpresas usadas.', ok: true });
      if (r.needsAi) {
        setMsg({ text: 'Fiesta abierta. Claude está preparando las sorpresas en segundo plano…', ok: true });
        void api<{ count: number }>('/api/admin/ai/generate', { body: { party: true } })
          .then((x) => setMsg({ text: `${x.count} juegos de Claude listos.`, ok: true }))
          .catch((e) => setMsg({ text: `No se pudieron generar las sorpresas: ${(e as Error).message}`, ok: false }));
      }
    } catch (e) {
      setMsg({ text: (e as Error).message, ok: false });
    } finally {
      busyRef.current = false;
      setBusy(false);
      await reload();
      onChanged();
    }
  }

  // Atajos: espacio, flecha derecha o "página siguiente" (lo que mandan los controles de presentaciones).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
      if (!data?.unlocked && !data?.test.active) return;
      if (e.key === ' ' || e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        void run('next');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.unlocked, data?.test.active]);

  async function save(patch: Partial<AutoData['settings']>) {
    await api('/api/admin/auto', { method: 'PUT', body: patch }).catch((e) => setMsg({ text: (e as Error).message, ok: false }));
    await reload();
  }

  if (!data) return null;
  const finished = data.screen.type === 'final';
  const running = data.unlocked || data.test.active;
  const testNames = (people.data ?? []).filter((p) => data.test.memberIds.includes(p.id)).map((p) => p.name).join(', ');

  return (
    <Card className="space-y-4 ring-2 ring-[#1ED760]/60">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#1ED760]">Modo automático</p>
          <p className="text-sm text-white/60">
            {data.unlocked
              ? 'Solo toca Siguiente (o la barra espaciadora / flecha →). Premios al azar con juegos intercalados.'
              : 'Abre la fiesta: los celulares entran a la sala de espera y la tele la muestra.'}
          </p>
        </div>
        <button type="button" className="text-xs font-bold text-white/50 underline" onClick={() => setShowSettings((x) => !x)}>
          {showSettings ? 'Ocultar ajustes' : 'Ajustes'}
        </button>
      </div>

      {data.test.active && !data.unlocked && (
        <div className="flex flex-wrap items-center gap-3 rounded-[14px] border-2 border-dashed border-[#CDF564]/60 p-3">
          <span className="min-w-0 flex-1 text-sm">
            <b className="text-[#CDF564]">Modo prueba</b> · solo para {testNames || '…'}. El resto sigue en pre-fiesta y no ve nada.
          </span>
          <Button
            size="sm"
            variant="danger"
            disabled={busy}
            onClick={() => {
              if (confirm('¿Terminar la prueba? Se deshacen las revelaciones, los juegos y las sorpresas usadas.')) void run('endTest');
            }}
          >
            Terminar prueba
          </Button>
        </div>
      )}

      {running ? (
        <div className="flex gap-2">
          <Button size="lg" variant="secondary" className="py-6 text-xl" disabled={busy} onClick={() => run('back')} title="Volver a la diapositiva anterior">
            ◀
          </Button>
          <Button size="lg" className="flex-1 py-6 text-xl" disabled={busy || finished} onClick={() => run('next')}>
            {busy ? 'Avanzando…' : finished ? 'La fiesta terminó' : `Siguiente ▶  ${data.label}`}
          </Button>
        </div>
      ) : null}
      {running && data.canFinish ? (
        <Button
          variant="danger"
          className="w-full"
          disabled={busy}
          onClick={() => confirm('¿Terminar la fiesta ahora? Se salta lo que queda y se pasa directo al anuncio de resultados.') && run('finish')}
        >
          🏁 Terminar fiesta (ir a los resultados)
        </Button>
      ) : null}
      {running ? null : (
        <div className="space-y-3">
        <Button
          size="lg"
          className="w-full py-6 text-xl"
          disabled={busy}
          onClick={() => {
            if (confirm('¿Abrir la fiesta? Se cierran votos, nominaciones, apuestas y respuestas, y todos entran a la sala.')) void run('start');
          }}
        >
          {busy ? 'Abriendo…' : '🎉 Abrir la fiesta'}
        </Button>
          <div className="flex flex-wrap items-end gap-2 rounded-[14px] bg-white/[0.04] p-3">
            <Field label="Probar solo con">
              <Select value={tester ?? ''} onChange={(e) => setTester(Number(e.target.value) || null)} className="w-56">
                <option value="">Elige tu usuario…</option>
                {(people.data ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Button variant="secondary" disabled={busy || !tester} onClick={() => run('test')}>
              🧪 Empezar prueba
            </Button>
            <p className="w-full text-xs text-white/45">
              La fiesta se abre solo en ese celular. Los demás siguen votando y apostando sin ver nada. Al terminar se deshace todo.
            </p>
          </div>
        </div>
      )}

      {running && data.pendingTrophies > 0 && (
        <p className="text-sm text-[#F5C542]">
          🏆 {data.pendingTrophies} trofeo(s) por mostrar: salen solos con “Siguiente” al terminar lo que está en pantalla.{' '}
          <button type="button" className="font-bold underline" disabled={busy} onClick={() => run('trophies')}>
            Mostrar ahora
          </button>
        </p>
      )}

      {msg && <Notice tone={msg.ok ? 'green' : 'red'}>{msg.text}</Notice>}

      {showSettings && (
        <div className="grid gap-3 md:grid-cols-3">
          <Field label="Un juego cada…" hint="Al azar dentro del rango. Los juegos y su orden los arma Claude (en IA)">
            <Select value={data.settings.gameEvery} onChange={(e) => save({ gameEvery: Number(e.target.value) })}>
              <option value={0}>Sin juegos</option>
              {[2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {Math.max(1, n - 1)}–{n} premios
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Qué se revela">
            <Select value={data.settings.include} onChange={(e) => save({ include: e.target.value as AutoData['settings']['include'] })}>
              <option value="all">Categorías y Mis números</option>
              <option value="categories">Solo categorías</option>
              <option value="questions">Solo Mis números</option>
              <option value="demo">Solo eventos de PRUEBA</option>
            </Select>
          </Field>
          <Field label="Nuestro 2026">
            <Select value={data.settings.timeline === 'off' ? 'off' : 'after_intro'} onChange={(e) => save({ timeline: e.target.value as AutoData['settings']['timeline'] })}>
              <option value="after_intro">En la presentación (día por día)</option>
              <option value="off">No mostrar</option>
            </Select>
          </Field>
        </div>
      )}
    </Card>
  );
}
