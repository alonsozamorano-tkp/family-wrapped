'use client';

import { useEffect, useMemo, useState } from 'react';
import { POINTS, type ProfileData, type ProfileItem } from '@fw/shared';
import { BetStrip, useBet } from '@/components/BetStrip';
import { MemberBetGrid } from '@/components/MemberBetGrid';
import { ImageUpload } from '@/components/ImageUpload';
import { SongAnswer } from '@/components/MediaSearch';
import { hasAnswer, NumberCard, type Answer } from '@/components/NumberCard';
import { BackLink, Button, cn, ErrorBox, Input, Loading, Notice } from '@/components/ui';
import { api, useApi } from '@/lib/client';

const toAnswer = (q: ProfileItem): Answer => ({ num: q.myAnswer?.valueNum ?? null, text: q.myAnswer?.valueText ?? '', media: q.myAnswer?.valueMedia ?? null });

/** Hoja para responder (o cambiar) una pregunta. */
function AnswerSheet({
  q,
  answer,
  data,
  myBet,
  onBet,
  onClose,
  onSaved,
}: {
  q: ProfileItem;
  answer: Answer | undefined;
  data: ProfileData;
  myBet: number | null;
  onBet: (v: number | null) => void;
  onClose: () => void;
  onSaved: (a: Answer) => void;
}) {
  const [num, setNum] = useState(answer?.num != null ? String(answer.num) : '');
  const [text, setText] = useState(answer?.text ?? '');
  const [media, setMedia] = useState(answer?.media ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = !data.betsLocked && q.phase !== 'revealed';
  const { bet, placeBet, busy: betBusy, error: betError } = useBet('question', q.id, myBet, onBet);
  const betPerson = data.members.find((m) => m.id === bet);

  async function save() {
    setBusy(true);
    setError(null);
    const n = num.replace(/[^\d.,]/g, '').replace(',', '.');
    const a: Answer = q.kind === 'number' ? { num: n !== '' ? Number(n) : null, text: '' } : { num: null, text: text.trim(), media: q.kind === 'song' ? media : null };
    try {
      await api('/api/profile', { method: 'PUT', body: { answers: [{ questionId: q.id, valueNum: a.num, valueText: a.text, valueMedia: a.media ?? null }] } });
      onSaved(a);
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div className="anim-rise max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-t-[28px] border-t-2 border-[#1ED760]/50 bg-[#121212] p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-xl font-black leading-tight">{q.prompt}</h2>
        {q.kind === 'number' && (
          <div className="flex items-center gap-2">
            <Input
              inputMode="decimal"
              pattern="[0-9]*[.,]?[0-9]*"
              autoFocus
              disabled={!open}
              value={num}
              // Solo números (con un decimal opcional): lo demás no se puede escribir
              onChange={(e) => setNum(onlyNumber(e.target.value))}
              placeholder="Tu número"
              className="max-w-44 text-2xl font-black"
            />
            {q.unit && <span className="text-white/60">{q.unit}</span>}
          </div>
        )}
        {q.kind === 'text' && <Input autoFocus disabled={!open} value={text} maxLength={200} onChange={(e) => setText(e.target.value)} placeholder="Tu respuesta" />}
        {q.kind === 'date' && <Input type="date" disabled={!open} value={text} onChange={(e) => setText(e.target.value)} className="max-w-48" />}
        {q.kind === 'song' && (
          <SongAnswer
            text={text}
            media={media}
            disabled={!open}
            onChange={(v) => {
              setText(v.text);
              setMedia(v.media);
            }}
          />
        )}
        {q.kind === 'photo' && <ImageUpload value={text || null} disabled={!open} size={140} onChange={(url) => setText(url ?? '')} />}
        {q.kind === 'choice' && (
          <div className="flex flex-wrap gap-2">
            {q.choices.map((c) => (
              <button
                key={c}
                disabled={!open}
                onClick={() => setText(text === c ? '' : c)}
                className={cn('rounded-[14px] px-4 py-2 text-sm font-bold transition', text === c ? 'fw-b-selected' : 'fw-b-secondary')}
              >
                {c}
              </button>
            ))}
          </div>
        )}
        {!open && <Notice>Esta pregunta ya se cerró: empezó la fiesta.</Notice>}
        {error && <Notice tone="red">{error}</Notice>}
        {open && (
          <Button size="lg" className="w-full" disabled={busy} onClick={save}>
            {busy ? 'Guardando…' : 'Guardar'}
          </Button>
        )}
        {q.kind === 'number' && q.inParty && q.phase !== 'revealed' && (
          <div className="space-y-3 rounded-[18px] border-2 border-[#F037A5]/40 p-3">
            <BetStrip
              option={betPerson ? { label: betPerson.name, imageUrl: null, memberEmoji: betPerson.emoji, memberColor: betPerson.color, memberPhoto: betPerson.photoUrl } : undefined}
              betsOpen={!data.betsLocked}
              busy={betBusy}
              onClear={() => placeBet(null)}
              prefix="Crees que el número más alto es de"
              question="¿Quién tiene el número más alto?"
              hint={`Esto es una apuesta, no tu respuesta. Si aciertas, +${POINTS.bet} puntos.`}
            />
            {!data.betsLocked && <MemberBetGrid members={data.members} bet={bet} busy={betBusy} onBet={placeBet} />}
            {betError && <Notice tone="red">{betError}</Notice>}
          </div>
        )}
        <Button variant="secondary" className="w-full" onClick={onClose}>
          Cerrar
        </Button>
      </div>
    </div>
  );
}

/** Deja solo dígitos y un separador decimal (coma o punto). */
function onlyNumber(raw: string) {
  const clean = raw.replace(/[^\d.,]/g, '');
  const i = clean.search(/[.,]/);
  return (i < 0 ? clean : clean.slice(0, i + 1) + clean.slice(i + 1).replace(/[.,]/g, '')).slice(0, 12);
}

export default function MyNumbersPage() {
  const { data, error, reload } = useApi<ProfileData>('/api/profile');
  const [answers, setAnswers] = useState<Record<number, Answer>>({});
  const [bets, setBets] = useState<Record<number, number | null>>({});
  const [editing, setEditing] = useState<number | null>(null);

  useEffect(() => {
    if (!data) return;
    setAnswers(Object.fromEntries(data.questions.map((q) => [q.id, toAnswer(q)])));
    setBets(Object.fromEntries(data.questions.map((q) => [q.id, q.myBet])));
    // Llegó desde una recomendación (/numeros?q=12): abrimos esa pregunta.
    const q = Number(new URLSearchParams(window.location.search).get('q'));
    if (q && data.questions.some((x) => x.id === q)) setEditing(q);
  }, [data]);

  // Primero las sin responder; al final las respondidas (según lo que había al abrir, para que no salten).
  const list = useMemo(() => {
    if (!data) return [];
    const mine = data.questions.filter((q) => q.section !== 'basic');
    const answered = (q: ProfileItem) => hasAnswer(toAnswer(q));
    return [...mine.filter((q) => !answered(q)), ...mine.filter((q) => answered(q))];
  }, [data]);

  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  const done = list.filter((q) => hasAnswer(answers[q.id])).length;
  const current = list.find((q) => q.id === editing);

  return (
    <main className="space-y-5 pb-10">
      <BackLink href="/inicio" />
      <header>
        <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#1ED760]">
          {done} de {list.length} respondidas
        </p>
        <h1 className="text-3xl font-black leading-tight tracking-tight">Mis números del 2026</h1>
        <p className="mt-1 text-sm text-white/60">Toca una tarjeta para responder. En la fiesta se revelan y se apuesta quién tiene el número más alto.</p>
      </header>

      <div className="grid grid-cols-2 gap-3">
        {list.map((q) => (
          <NumberCard key={q.id} q={q} answer={answers[q.id]} bet={bets[q.id] ?? null} onOpen={() => setEditing(q.id)} />
        ))}
      </div>

      {current && (
        <AnswerSheet
          key={current.id}
          q={current}
          answer={answers[current.id]}
          data={data}
          myBet={bets[current.id] ?? null}
          onBet={(v) => setBets((m) => ({ ...m, [current.id]: v }))}
          onClose={() => setEditing(null)}
          onSaved={(a) => setAnswers((m) => ({ ...m, [current.id]: a }))}
        />
      )}
    </main>
  );
}
