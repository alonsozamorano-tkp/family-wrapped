'use client';

import { useMemo, useRef, useState } from 'react';
import { canVoteFor, type OptionItem } from '@fw/shared';
import { api } from '@/lib/client';
import { OptionVisual } from '../Avatar';
import { Button, cn, Notice } from '../ui';
import { BetStrip, useCategoryBet } from '../BetStrip';
import type { ModeProps } from './types';

const THRESHOLD = 90;

export function SwipeMode({
  category,
  options,
  myVotes,
  meId,
  onSaved,
  myBet = null,
  betsOpen = false,
}: ModeProps & { myBet?: number | null; betsOpen?: boolean }) {
  const { bet, placeBet, busy: betBusy, error: betError } = useCategoryBet(category.id, myBet);
  const betOption = options.find((o) => o.id === bet);
  const betBar = <BetStrip option={betOption} betsOpen={betsOpen} busy={betBusy} onClear={() => placeBet(null)} hint="Toca “Apostar a que gana” en un candidato. Si aciertas, +1 punto." />;
  /** Botón explícito: apuesta por ESTE candidato (no es un voto). */
  const betButton = (o: OptionItem, small = false) =>
    betsOpen &&
    (bet === o.id ? (
      <span className={cn('rounded-lg bg-[#F037A5] px-2.5 py-1 font-extrabold text-black', small ? 'text-[11px]' : 'text-xs')}>Tu apuesta</span>
    ) : (
      <Button size="sm" variant="secondary" disabled={betBusy} onClick={() => placeBet(o.id)}>
        {small ? 'Apostar' : `Apostar a que gana ${o.label}`}
      </Button>
    ));
  const eligible = useMemo(() => options.filter((o) => canVoteFor(category, o, meId)), [options, category, meId]);
  const [decided, setDecided] = useState<Map<number, number>>(() => new Map(myVotes.map((v) => [v.optionId, v.value])));
  const [dx, setDx] = useState(0);
  const [leaving, setLeaving] = useState<0 | 1 | -1>(0);
  const [error, setError] = useState<string | null>(null);
  const start = useRef<number | null>(null);

  const queue = eligible.filter((o) => !decided.has(o.id));
  const current = queue[0];
  const next = queue[1];

  async function save(option: OptionItem, like: boolean) {
    setDecided((m) => new Map(m).set(option.id, like ? 1 : 0));
    try {
      await api(`/api/categories/${category.id}/votes`, { body: { optionId: option.id, value: like ? 1 : 0 } });
      setError(null);
    } catch (e) {
      setError((e as Error).message);
      setDecided((m) => {
        const n = new Map(m);
        n.delete(option.id);
        return n;
      });
    }
  }

  function decide(like: boolean) {
    if (!current || leaving) return;
    setLeaving(like ? 1 : -1);
    setDx(like ? 600 : -600);
    const option = current;
    setTimeout(() => {
      void save(option, like);
      setLeaving(0);
      setDx(0);
    }, 220);
  }

  async function flip(id: number) {
    const option = eligible.find((o) => o.id === id);
    if (option) await save(option, decided.get(id) !== 1);
  }

  async function restart() {
    try {
      await api(`/api/categories/${category.id}/votes`, { method: 'DELETE' });
      setDecided(new Map());
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (eligible.length === 0) return <p className="text-white/50">Todavía no hay opciones.</p>;

  // ── Terminado: resumen ──
  if (!current) {
    const likes = eligible.filter((o) => decided.get(o.id) === 1);
    return (
      <div className="space-y-4">
        {betBar}
        <Notice>
          ¡Listo! Te gustaron {likes.length} de {eligible.length}. Toca una opción para cambiar tu decisión.
        </Notice>
        <ul className="space-y-2">
          {eligible.map((o) => {
            const liked = decided.get(o.id) === 1;
            return (
              <li key={o.id} className="flex items-center gap-2 rounded-[14px] bg-white/[0.06] p-2.5">
                <button onClick={() => flip(o.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <OptionVisual option={o} size={44} />
                  <span className="flex-1 truncate font-bold">{o.label}</span>
                  <span className="text-2xl">{liked ? '❤️' : '✖️'}</span>
                </button>
                {betButton(o, true)}
              </li>
            );
          })}
        </ul>
        {(error || betError) && <Notice tone="red">{error ?? betError}</Notice>}
        <Button variant="secondary" className="w-full" onClick={restart}>
          Volver a empezar
        </Button>
      </div>
    );
  }

  // ── Tarjetas ──
  const rotation = dx / 18;
  const likeOpacity = Math.min(1, Math.max(0, dx / THRESHOLD));
  const nopeOpacity = Math.min(1, Math.max(0, -dx / THRESHOLD));

  return (
    <div className="space-y-5">
      {betBar}
      <p className="text-center text-sm text-white/50">
        {eligible.length - queue.length + 1} de {eligible.length}
      </p>

      <div className="relative mx-auto h-[26rem] w-full max-w-sm">
        {next && (
          <div className="absolute inset-0 scale-95 rounded-3xl bg-white/[0.05] p-5 opacity-60">
            <SwipeCardContent option={next} />
          </div>
        )}
        <div
          className={cn(
            'absolute inset-0 touch-none select-none rounded-3xl bg-gradient-to-b from-neutral-800 to-neutral-900 p-5 shadow-2xl',
            start.current === null && 'transition-transform duration-200',
          )}
          style={{ transform: `translateX(${dx}px) rotate(${rotation}deg)` }}
          onPointerDown={(e) => {
            if (leaving) return;
            start.current = e.clientX;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (start.current !== null) setDx(e.clientX - start.current);
          }}
          onPointerUp={() => {
            if (start.current === null) return;
            start.current = null;
            if (dx > THRESHOLD) decide(true);
            else if (dx < -THRESHOLD) decide(false);
            else setDx(0);
          }}
          onPointerCancel={() => {
            start.current = null;
            setDx(0);
          }}
        >
          <span
            className="absolute left-5 top-6 -rotate-12 rounded-lg border-4 border-[#1ED760] px-3 py-1 text-2xl font-black text-[#1ED760]"
            style={{ opacity: likeOpacity }}
          >
            ME GUSTA
          </span>
          <span
            className="absolute right-5 top-6 rotate-12 rounded-lg border-4 border-red-500 px-3 py-1 text-2xl font-black text-red-500"
            style={{ opacity: nopeOpacity }}
          >
            NOPE
          </span>
          <SwipeCardContent option={current} />
        </div>
      </div>

      <div className="flex items-center justify-center gap-8">
        <button
          aria-label="No me gusta"
          onClick={() => decide(false)}
          className="flex h-16 w-16 items-center justify-center rounded-full bg-white/10 text-3xl transition active:scale-90"
        >
          ✖️
        </button>
        <button
          aria-label="Me gusta"
          onClick={() => decide(true)}
          className="flex h-20 w-20 items-center justify-center rounded-full bg-[#1ED760] text-4xl transition active:scale-90"
        >
          ❤️
        </button>
      </div>
      {betsOpen && <div className="flex justify-center">{betButton(current)}</div>}
      {(error || betError) && <Notice tone="red">{error ?? betError}</Notice>}
    </div>
  );
}

function SwipeCardContent({ option }: { option: OptionItem }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 text-center">
      <OptionVisual option={option} size={200} className="pointer-events-none !rounded-3xl" />
      <div>
        <p className="text-2xl font-black">{option.label}</p>
        {option.description && <p className="mt-1 text-sm text-white/60">{option.description}</p>}
        {option.reasons[0] && <p className="mt-3 text-sm italic text-white/50">“{option.reasons[0]}”</p>}
      </div>
    </div>
  );
}
