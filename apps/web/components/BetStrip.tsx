'use client';

import { useState } from 'react';
import type { OptionItem } from '@fw/shared';
import { api } from '@/lib/client';
import { Avatar } from './Avatar';

/** Apuesta de una categoría: quién crees que gana (independiente de tu voto). */
export function useCategoryBet(categoryId: number, initial: number | null) {
  const [bet, setBet] = useState<number | null>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function placeBet(id: number | null) {
    setBusy(true);
    setError(null);
    const previous = bet;
    setBet(id);
    try {
      if (id === null) await api('/api/bets', { method: 'DELETE', body: { targetKind: 'category', targetId: categoryId } });
      else await api('/api/bets', { body: { targetKind: 'category', targetId: categoryId, choice: id } });
    } catch (e) {
      setBet(previous);
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return { bet, placeBet, busy, error };
}

/** Franja "Tu apuesta": muestra a quién le apostaste, o cómo apostar. */
export function BetStrip({
  option,
  betsOpen,
  busy,
  onClear,
  hint = 'Toca “Apostar” en un candidato. Si aciertas, +1 punto en la fiesta.',
}: {
  option: OptionItem | undefined;
  betsOpen: boolean;
  busy: boolean;
  onClear: () => void;
  hint?: string;
}) {
  return (
    <section className="flex items-center gap-3 rounded-[20px] bg-[#121212] p-3.5">
      {option ? (
        option.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={option.imageUrl} alt="" className="h-12 w-12 shrink-0 rounded-[12px] object-cover" />
        ) : (
          <Avatar emoji={option.memberEmoji} color={option.memberColor} photo={option.memberPhoto} name={option.label} size={48} />
        )
      ) : (
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[12px] border-2 border-dashed border-[#F037A5]/50 text-xl font-black text-[#F037A5]">
          ?
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-xs font-extrabold uppercase tracking-widest text-[#F037A5]">Tu apuesta</p>
        <p className="truncate text-sm font-bold">
          {option ? `Crees que gana ${option.label}` : betsOpen ? '¿Quién crees que gana?' : 'No apostaste'}
        </p>
        <p className="text-xs text-white/50">{betsOpen ? hint : 'Las apuestas se cerraron.'}</p>
      </div>
      {betsOpen && option && (
        <button type="button" disabled={busy} onClick={onClear} className="shrink-0 text-xs text-white/50 underline">
          Quitar
        </button>
      )}
    </section>
  );
}
