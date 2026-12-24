'use client';

import { useState } from 'react';
import {
  SECTION_INFO,
  type AdminQuestion,
  type Category,
  type CategoryStep,
  type GameRoundWithCount,
  type MemberPublic,
  type MusicEntryWithMember,
  type PartyScreen,
  type PickItem,
  type RoundStatus,
  type ScreenData,
} from '@fw/shared';
import { Avatar } from '@/components/Avatar';
import { AutoPilot } from '@/components/admin/AutoPilot';
import { PartyTextsEditor } from '@/components/admin/PartyTextsEditor';
import { DemoEvents } from '@/components/admin/DemoEvents';
import { GamesControl } from '@/components/admin/GamesControl';
import { Badge, Button, Card, cn, Field, Input, Loading, Notice, SectionTitle, Select } from '@/components/ui';
import { api, useApi } from '@/lib/client';

const opts = { loginPath: '/admin/login' };

export default function PartyControl() {
  const screen = useApi<ScreenData>('/api/admin/screen', { ...opts, refresh: 2500 });
  const cats = useApi<Category[]>('/api/admin/categories', { ...opts, refresh: 5000 });
  const questions = useApi<AdminQuestion[]>('/api/admin/questions', { ...opts, refresh: 5000 });
  const rounds = useApi<GameRoundWithCount[]>('/api/admin/rounds', { ...opts, refresh: 3000 });
  const music = useApi<MusicEntryWithMember[]>('/api/admin/music', opts);
  const people = useApi<MemberPublic[]>('/api/members');
  const ai = useApi<{ queued: number; revealedCount: number; nextAt: number | null; due: boolean }>('/api/admin/ai/status', { ...opts, refresh: 3000 });
  const [notice, setNotice] = useState<string | null>(null);
  const [prompt, setPrompt] = useState('');
  const [correct, setCorrect] = useState('');
  const [include, setInclude] = useState<'all' | 'categories' | 'questions'>('all');
  const [showRevealed, setShowRevealed] = useState(false);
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
      await Promise.all([screen.reload(), cats.reload(), rounds.reload(), questions.reload(), ai.reload()]);
    }
  }

  const show = (s: PartyScreen) => run(() => api('/api/admin/screen', { method: 'PUT', body: s }));
  const pick = (style: 'wheel' | 'slot') =>
    run(async () => {
      const r = await api<{ surprise: string | null }>('/api/admin/picker', { body: { style, include } });
      setNotice(r.surprise ? `✨ ¡Tocaba sorpresa! En pantalla: "${r.surprise}". Cuando todos respondan: Cerrar respuestas → Revelar (abajo, en Rondas).` : null);
    });
  const launchSurprise = () =>
    run(async () => {
      const r = await api<{ prompt: string }>('/api/admin/ai/launch', { method: 'POST' });
      setNotice(`✨ Sorpresa en pantalla: "${r.prompt}". Cuando todos respondan: Cerrar respuestas → Revelar (abajo, en Rondas).`);
    });
  const createRound = (body: Record<string, unknown>) => run(() => api('/api/admin/rounds', { body: { ...body, show: true } }));
  const setStatus = (id: number, status: RoundStatus) => run(() => api(`/api/admin/rounds/${id}`, { method: 'PATCH', body: { status } }));
  const removeRound = (id: number) => {
    if (confirm('¿Borrar esta ronda y sus respuestas?')) void run(() => api(`/api/admin/rounds/${id}`, { method: 'DELETE' }));
  };

  if (!screen.data || !cats.data || !questions.data) return <Loading />;

  const allCats = cats.data.filter((c) => c.phase !== 'draft');
  const allQuestions = questions.data.filter((q) => q.phase !== 'draft' && q.inParty);
  const pendingCats = allCats.filter((c) => c.phase !== 'revealed');
  const pendingQs = allQuestions.filter((q) => q.phase !== 'revealed');
  const revealedCats = allCats.filter((c) => c.phase === 'revealed');
  const revealedQs = allQuestions.filter((q) => q.phase === 'revealed');

  const describe = (s: PartyScreen): string => {
    switch (s.type) {
      case 'welcome':
        return '👋 Bienvenida';
      case 'lobby':
        return '🚪 Sala de espera';
      case 'family':
        return '📊 Estadísticas de la familia';
      case 'leaderboard':
        return '🏅 Tabla de puntuaciones';
      case 'final':
        return '🏁 Tabla final';
      case 'preparing':
        return '✨ Preparando fiesta…';
      case 'game':
        return `🎲 Juego #${s.gameId}`;
      case 'trophy':
        return '🏆 Trofeo completado';
      case 'intro':
        return `🎬 Presentación (${s.slide + 1})`;
      case 'timeline':
        return `🗓️ Nuestro 2026${(s.step ?? -1) >= 0 ? ` (paso ${(s.step ?? 0) + 1})` : ''}`;
      case 'kitty':
        return '🐾 Dedicatoria a Kitty';
      case 'back':
        return '🎉 De vuelta a la fiesta';
      case 'progress':
        return '📊 ¿Quién usó más la app?';
      case 'claudito':
        return '🤖 JUEGO CLAUDITO';
      case 'picker':
        return `${s.style === 'wheel' ? '🎡 Ruleta' : '🎰 Tragamonedas'} → ${s.items[s.chosen]?.title ?? ''}`;
      case 'music':
        return `🎧 Música de ${people.data?.find((p) => p.id === s.memberId)?.name ?? '…'}`;
      case 'round':
        return `🎮 Ronda: ${rounds.data?.find((r) => r.id === s.roundId)?.prompt ?? '…'}`;
      case 'question': {
        const q = questions.data!.find((x) => x.id === s.questionId);
        return `📋 ${q?.prompt ?? 'Pregunta'} (${s.step === 'intro' ? 'presentación' : 'resultados'})`;
      }
      case 'category': {
        const c = cats.data!.find((x) => x.id === s.categoryId);
        const step = { intro: 'presentación', nominees: 'candidatos', results: 'resultados' }[s.step];
        return `${c?.emoji ?? ''} ${c?.title ?? 'Categoría'} (${step})`;
      }
    }
  };

  const chosen: PickItem | null = current?.type === 'picker' ? current.items[current.chosen] ?? null : null;

  const catStep = (c: Category, step: CategoryStep, label: string) => {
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

  const qStep = (q: AdminQuestion, step: 'intro' | 'results', label: string) => {
    const s: PartyScreen = { type: 'question', questionId: q.id, step };
    return (
      <Button
        size="sm"
        variant={isCurrent(s) ? 'primary' : 'secondary'}
        onClick={() => {
          if (step === 'results' && q.phase !== 'revealed' && !confirm(`¿Revelar "${q.prompt}"?`)) return;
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

  const catRow = (c: Category) => (
    <Card key={c.id} className={cn('flex flex-wrap items-center gap-2 py-3', chosen?.kind === 'category' && chosen.id === c.id && 'ring-2 ring-amber-300')}>
      <span className="text-2xl">{c.emoji}</span>
      <span className="min-w-0 flex-1 font-bold">{c.title}</span>
      {c.phase === 'revealed' && <Badge tone="green">Revelada</Badge>}
      {catStep(c, 'intro', '1. Presentar')}
      {catStep(c, 'nominees', c.section === 'family' ? '2. Candidatos' : '2. Nominados')}
      {catStep(c, 'results', '3. Resultados')}
    </Card>
  );

  const qRow = (q: AdminQuestion) => (
    <Card key={q.id} className={cn('flex flex-wrap items-center gap-2 py-3', chosen?.kind === 'question' && chosen.id === q.id && 'ring-2 ring-amber-300')}>
      <span className="text-2xl">{q.kind === 'number' ? '📈' : q.kind === 'photo' ? '📸' : '📋'}</span>
      <span className="min-w-0 flex-1 font-bold">{q.prompt}</span>
      <span className="text-xs text-white/50">{q.answerCount} resp.</span>
      {q.phase === 'revealed' && <Badge tone="green">Revelada</Badge>}
      {qStep(q, 'intro', '1. Presentar')}
      {qStep(q, 'results', '2. Resultados')}
    </Card>
  );

  return (
    <main className="space-y-6">
      <div className="sticky top-14 z-10 -mx-4 bg-black/90 px-4 py-3 backdrop-blur md:-mx-8 md:px-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-white/50">En pantalla ahora</p>
            <p className="text-xl font-black">{current ? describe(current) : '—'}</p>
          </div>
          <Badge tone="green">📱 {screen.data.participants} en la sala</Badge>
        </div>
        {!screen.data.state.partyUnlocked && (
          <p className="text-xs text-amber-300">La fiesta sigue bloqueada: ábrela con el botón de abajo.</p>
        )}
      </div>
      {error && <Notice tone="red">{error}</Notice>}
      {notice && <Notice>{notice}</Notice>}

      <AutoPilot onChanged={() => void Promise.all([screen.reload(), cats.reload(), rounds.reload(), questions.reload(), ai.reload()])} />

      <PartyTextsEditor />

      <DemoEvents onShow={(s) => void show(s)} />

      <details className="group">
        <summary className="cursor-pointer text-sm font-bold text-white/50">Control manual (por si quieres elegir tú)</summary>
        <div className="mt-4 space-y-6">

      {ai.data && (
        <Card className={cn('flex flex-wrap items-center gap-3', ai.data.due && 'bg-fuchsia-500/20 ring-2 ring-fuchsia-400')}>
          <span className="text-2xl">✨</span>
          <span className="min-w-0 flex-1 text-sm">
            {ai.data.due ? (
              <b className="text-fuchsia-200">¡Toca sorpresa! La próxima ruleta/tragamonedas la lanza sola (o lánzala ahora).</b>
            ) : ai.data.queued === 0 ? (
              <span className="text-white/60">No hay sorpresas en cola. Prepáralas en ✨ Claude.</span>
            ) : (
              <span className="text-white/70">
                Próxima sorpresa después de {Math.max(0, (ai.data.nextAt ?? 0) - ai.data.revealedCount)} revelación(es) más.
              </span>
            )}
            <span className="ml-2 text-white/40">({ai.data.queued} en cola)</span>
          </span>
          <Button size="sm" variant={ai.data.due ? 'primary' : 'secondary'} disabled={ai.data.queued === 0} onClick={launchSurprise}>
            Lanzar sorpresa ahora
          </Button>
        </Card>
      )}

      <div className="flex flex-wrap gap-2">
        {quick({ type: 'welcome' }, '👋 Bienvenida')}
        {quick({ type: 'lobby' }, '🚪 Sala de espera')}
        {quick({ type: 'intro', slide: 0 }, '🎬 Presentación')}
        {quick({ type: 'kitty' }, '🐾 Kitty')}
        <Button variant="secondary" onClick={() => void show({ type: 'timeline', step: -1 })}>
          🗓️ Nuestro 2026
        </Button>
        {quick({ type: 'leaderboard' }, '🏅 Tabla de puntuaciones')}
        {quick({ type: 'family' }, '📊 Estadísticas familia')}
        <Button
          variant={isCurrent({ type: 'final' }) ? 'primary' : 'danger'}
          onClick={() => {
            const pending = pendingCats.length + pendingQs.length;
            if (!confirm(pending ? `Quedan ${pending} sin revelar. ¿Terminar la fiesta y mostrar la tabla final?` : '¿Mostrar la tabla final?')) return;
            void show({ type: 'final' });
          }}
        >
          🏁 Terminar fiesta (tabla final)
        </Button>
      </div>

      {/* ── Siguiente categoría ── */}
      <SectionTitle>⏭️ Siguiente categoría</SectionTitle>
      <Card className="space-y-4">
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Elegir entre">
            <Select value={include} onChange={(e) => setInclude(e.target.value as typeof include)} className="w-56">
              <option value="all">Todo lo pendiente ({pendingCats.length + pendingQs.length})</option>
              <option value="categories">Solo categorías ({pendingCats.length})</option>
              <option value="questions">Solo datos ({pendingQs.length})</option>
            </Select>
          </Field>
          <Button onClick={() => pick('wheel')}>🎡 Ruleta</Button>
          <Button onClick={() => pick('slot')}>🎰 Tragamonedas</Button>
          <span className="text-sm text-white/40">…o elige a mano abajo 👇</span>
        </div>
        {chosen && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl bg-amber-300/10 p-3">
            <span className="text-lg">
              Salió: <b>{chosen.emoji} {chosen.title}</b>
            </span>
            <Button
              size="sm"
              onClick={() =>
                show(chosen.kind === 'category' ? { type: 'category', categoryId: chosen.id, step: 'intro' } : { type: 'question', questionId: chosen.id, step: 'intro' })
              }
            >
              Presentar →
            </Button>
            <Button size="sm" variant="ghost" onClick={() => pick(current?.type === 'picker' ? current.style : 'wheel')}>
              Girar de nuevo
            </Button>
          </div>
        )}
      </Card>

      {/* ── Elegir a mano ── */}
      {(['awards', 'family'] as const).map((section) => {
        const list = pendingCats.filter((c) => c.section === section);
        if (!list.length) return null;
        return (
          <div key={section} className="space-y-2">
            <SectionTitle>
              {SECTION_INFO[section].emoji} {SECTION_INFO[section].label} ({list.length})
            </SectionTitle>
            {list.map(catRow)}
          </div>
        );
      })}
      {pendingQs.length > 0 && (
        <div className="space-y-2">
          <SectionTitle>📋 Mi año en datos ({pendingQs.length})</SectionTitle>
          {pendingQs.map(qRow)}
        </div>
      )}
      {pendingCats.length + pendingQs.length === 0 && (
        <Notice>🎉 Ya se reveló todo. La tele pasa sola a la tabla final unos segundos después del último resultado (o tócalo arriba: 🏁 Terminar fiesta).</Notice>
      )}

      {revealedCats.length + revealedQs.length > 0 && (
        <div className="space-y-2">
          <button onClick={() => setShowRevealed((x) => !x)} className="text-sm font-bold text-white/60">
            {showRevealed ? '▾' : '▸'} Ya reveladas ({revealedCats.length + revealedQs.length})
          </button>
          {showRevealed && (
            <>
              {revealedCats.map(catRow)}
              {revealedQs.map(qRow)}
            </>
          )}
        </div>
      )}

      {/* ── Juegos (Adivina quién es y los que vengan) ── */}
      <SectionTitle>🎲 Juegos</SectionTitle>
      <GamesControl onChanged={() => void screen.reload()} />

      {/* ── Juegos extra ── */}
      <SectionTitle>🎧 Juego de música</SectionTitle>
      <Button onClick={() => createRound({ kind: 'music' })}>🎲 Ronda al azar: ¿de quién es este Wrapped?</Button>
      <div className="grid gap-2 md:grid-cols-2">
        {music.data?.map((e) => (
          <Card key={e.memberId} className="flex items-center gap-2 py-2">
            <Avatar emoji={e.emoji} color={e.color} photo={e.photoUrl} size={32} />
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
          <Input value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="¿Quién dijo “…”?" />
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
            <Card key={r.id} className={cn('flex flex-wrap items-center gap-2', isCurrent(s) && 'ring-2 ring-[#1ED760]')}>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">
                  {r.kind === 'ai' && '✨ '}
                  {r.prompt}
                </span>
                <span className="text-xs text-white/50">
                  {r.answerCount} respuestas · {r.points} pts · {r.status === 'open' ? '🟢 abierta' : r.status === 'closed' ? '⏸️ cerrada' : '✅ revelada'}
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

        </div>
      </details>

      <div className="border-t border-white/10 pt-6">
        <Button
          variant="ghost"
          onClick={() => {
            if (confirm('¿Vaciar la sala de espera? (útil después de un ensayo)')) void run(() => api('/api/admin/party-reset', { method: 'POST' }));
          }}
        >
          Vaciar sala de espera
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            if (confirm('¿Dejar todas las categorías y preguntas sin revelar otra vez? (después del ensayo; no borra votos ni apuestas)'))
              void run(() => api('/api/admin/reveals-reset', { method: 'POST' }));
          }}
        >
          Deshacer revelaciones del ensayo
        </Button>
      </div>
    </main>
  );
}
