'use client';

import { useState } from 'react';
import type {
  Category,
  CategoryStep,
  GameRoundWithCount,
  MemberPublic,
  MusicEntryWithMember,
  PartyScreen,
  RoundStatus,
  ScreenData,
} from '@fw/shared';
import { Avatar } from '@/components/Avatar';
import { Badge, Button, Card, cn, Field, Input, Loading, Notice, SectionTitle, Select } from '@/components/ui';
import { api, useApi } from '@/lib/client';

const opts = { loginPath: '/admin/login' };

export default function PartyControl() {
  const screen = useApi<ScreenData>('/api/admin/screen', { ...opts, refresh: 3000 });
  const cats = useApi<Category[]>('/api/admin/categories', opts);
  const rounds = useApi<GameRoundWithCount[]>('/api/admin/rounds', { ...opts, refresh: 3000 });
  const music = useApi<MusicEntryWithMember[]>('/api/admin/music', opts);
  const people = useApi<MemberPublic[]>('/api/members');
  const [prompt, setPrompt] = useState('');
  const [correct, setCorrect] = useState('');
  const [error, setError] = useState<string | null>(null);

  const current = screen.data?.state.screen;
  const isCurrent = (s: PartyScreen) => !!current && JSON.stringify(current) === JSON.stringify(s);

  async function run(fn: () => Promise<unknown>) {
    try {
      setError(null);
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      await Promise.all([screen.reload(), cats.reload(), rounds.reload()]);
    }
  }

  const show = (s: PartyScreen) => run(() => api('/api/admin/screen', { method: 'PUT', body: s }));
  const createRound = (body: Record<string, unknown>) => run(() => api('/api/admin/rounds', { body: { ...body, show: true } }));
  const setStatus = (id: number, status: RoundStatus) =>
    run(() => api(`/api/admin/rounds/${id}`, { method: 'PATCH', body: { status } }));
  const removeRound = (id: number) => {
    if (confirm('¿Borrar esta ronda y sus respuestas?')) void run(() => api(`/api/admin/rounds/${id}`, { method: 'DELETE' }));
  };

  if (!screen.data || !cats.data) return <Loading />;

  const visibleCats = cats.data.filter((c) => c.phase !== 'draft');
  const describe = (s: PartyScreen) => {
    switch (s.type) {
      case 'welcome':
        return 'Bienvenida';
      case 'family':
        return 'Estadísticas de la familia';
      case 'leaderboard':
        return 'Ranking del juego';
      case 'music':
        return `Tarjeta de música de ${people.data?.find((p) => p.id === s.memberId)?.name ?? '…'}`;
      case 'round':
        return `Ronda: ${rounds.data?.find((r) => r.id === s.roundId)?.prompt ?? '…'}`;
      case 'category': {
        const c = cats.data!.find((x) => x.id === s.categoryId);
        const step = { intro: 'presentación', nominees: 'nominados', results: 'resultados' }[s.step];
        return `${c?.emoji ?? ''} ${c?.title ?? 'Categoría'} (${step})`;
      }
    }
  };

  const stepButton = (c: Category, step: CategoryStep, label: string) => {
    const s: PartyScreen = { type: 'category', categoryId: c.id, step };
    return (
      <Button
        size="sm"
        variant={isCurrent(s) ? 'primary' : 'secondary'}
        onClick={() => {
          if (step === 'results' && c.phase !== 'revealed' && !confirm(`¿Revelar los resultados de "${c.title}"?`)) return;
          void show(s);
        }}
      >
        {label}
      </Button>
    );
  };

  const quick = (s: PartyScreen, label: string) => (
    <Button variant={isCurrent(s) ? 'primary' : 'secondary'} onClick={() => show(s)}>
      {label}
    </Button>
  );

  return (
    <main className="space-y-6">
      <div className="sticky top-14 z-10 -mx-4 bg-black/90 px-4 py-3 backdrop-blur md:-mx-8 md:px-8">
        <p className="text-xs font-bold uppercase tracking-widest text-white/50">En pantalla ahora</p>
        <p className="text-xl font-black">{current ? describe(current) : '—'}</p>
        {!screen.data.state.partyUnlocked && (
          <p className="text-xs text-amber-300">
            ⚠️ La fiesta sigue bloqueada: los celulares no pueden jugar. Libérala en Resumen.
          </p>
        )}
      </div>
      {error && <Notice tone="red">{error}</Notice>}

      <div className="flex flex-wrap gap-2">
        {quick({ type: 'welcome' }, '👋 Bienvenida')}
        {quick({ type: 'family' }, '📊 Estadísticas familia')}
        {quick({ type: 'leaderboard' }, '🏅 Ranking del juego')}
      </div>

      <SectionTitle>🏆 Categorías</SectionTitle>
      <p className="-mt-2 text-sm text-white/50">
        Sugerencia: Presentar → Nominados → 🔮 Predicción (los celulares apuestan) → Resultados.
      </p>
      <div className="space-y-2">
        {visibleCats.map((c) => (
          <Card key={c.id} className="flex flex-wrap items-center gap-2">
            <span className="text-2xl">{c.emoji}</span>
            <span className="min-w-0 flex-1 font-bold">{c.title}</span>
            {c.phase === 'revealed' ? <Badge tone="green">Revelada</Badge> : <Badge>{c.phase}</Badge>}
            {stepButton(c, 'intro', '1. Presentar')}
            {stepButton(c, 'nominees', '2. Nominados')}
            <Button size="sm" variant="secondary" onClick={() => createRound({ kind: 'predict', categoryId: c.id })}>
              🔮 Predicción
            </Button>
            {stepButton(c, 'results', '3. Resultados')}
          </Card>
        ))}
        {visibleCats.length === 0 && <p className="text-white/50">No hay categorías activas.</p>}
      </div>

      <SectionTitle>🎧 Música</SectionTitle>
      <Button onClick={() => createRound({ kind: 'music' })}>🎲 Ronda al azar: ¿de quién es este Wrapped?</Button>
      <div className="grid gap-2 md:grid-cols-2">
        {music.data?.map((e) => (
          <Card key={e.memberId} className="flex items-center gap-2 py-2">
            <Avatar emoji={e.emoji} color={e.color} size={32} />
            <span className="flex-1 font-semibold">{e.name}</span>
            <Button size="sm" variant="secondary" onClick={() => createRound({ kind: 'music', memberId: e.memberId })}>
              Ronda
            </Button>
            <Button
              size="sm"
              variant={isCurrent({ type: 'music', memberId: e.memberId }) ? 'primary' : 'secondary'}
              onClick={() => show({ type: 'music', memberId: e.memberId })}
            >
              Tarjeta
            </Button>
          </Card>
        ))}
      </div>

      <SectionTitle>❓ Pregunta libre</SectionTitle>
      <Card className="grid gap-3 md:grid-cols-[1fr_220px_auto] md:items-end">
        <Field label="Pregunta" hint="Los celulares eligen a un integrante">
          <Input value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="¿Quién dijo “…”? / ¿Quién es más probable que…?" />
        </Field>
        <Field label="Respuesta correcta">
          <Select value={correct} onChange={(e) => setCorrect(e.target.value)}>
            <option value="">Sin respuesta (encuesta)</option>
            {people.data?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.emoji} {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <Button
          disabled={!prompt.trim()}
          onClick={() => {
            void createRound({ kind: 'custom', prompt, correctMemberId: correct ? Number(correct) : null });
            setPrompt('');
            setCorrect('');
          }}
        >
          Lanzar
        </Button>
      </Card>

      <SectionTitle>🎮 Rondas</SectionTitle>
      <div className="space-y-2">
        {rounds.data?.map((r) => {
          const s: PartyScreen = { type: 'round', roundId: r.id };
          return (
            <Card key={r.id} className={cn('flex flex-wrap items-center gap-2', isCurrent(s) && 'ring-2 ring-[#1db954]')}>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{r.prompt}</span>
                <span className="text-xs text-white/50">
                  {r.answerCount} respuestas · {r.points} pts ·{' '}
                  {r.status === 'open' ? '🟢 abierta' : r.status === 'closed' ? '⏸️ cerrada' : '✅ revelada'}
                </span>
              </span>
              <Button size="sm" variant={isCurrent(s) ? 'primary' : 'secondary'} onClick={() => show(s)}>
                Mostrar
              </Button>
              {r.status === 'open' && (
                <Button size="sm" variant="secondary" onClick={() => setStatus(r.id, 'closed')}>
                  Cerrar respuestas
                </Button>
              )}
              {r.status !== 'revealed' && (
                <Button size="sm" onClick={() => setStatus(r.id, 'revealed')}>
                  Revelar
                </Button>
              )}
              {r.status !== 'open' && (
                <Button size="sm" variant="ghost" onClick={() => setStatus(r.id, 'open')}>
                  Reabrir
                </Button>
              )}
              <Button size="sm" variant="danger" onClick={() => removeRound(r.id)}>
                ✕
              </Button>
            </Card>
          );
        })}
        {rounds.data?.length === 0 && <p className="text-white/50">Aún no hay rondas.</p>}
      </div>
    </main>
  );
}
