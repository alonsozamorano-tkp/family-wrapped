'use client';

import { useState } from 'react';
import { POINTS, type OptionItem } from '@fw/shared';
import { api } from '@/lib/client';
import { Avatar } from './Avatar';

/** Ícono de ticket (apuesta). */
export function TicketIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2.2a.8.8 0 0 1-.6.78 2.1 2.1 0 0 0 0 4.04.8.8 0 0 1 .6.78V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2.2a.8.8 0 0 1 .6-.78 2.1 2.1 0 0 0 0-4.04A.8.8 0 0 1 3 9.2V7Zm11 .5a.75.75 0 0 0-1.5 0v1a.75.75 0 0 0 1.5 0v-1Zm0 4a.75.75 0 0 0-1.5 0v1a.75.75 0 0 0 1.5 0v-1Zm0 4a.75.75 0 0 0-1.5 0v1a.75.75 0 0 0 1.5 0v-1Z" />
    </svg>
  );
}

/** Etiqueta rosada con ticket: "ya apostaste aquí". */
export function BetTag({ label = 'Apostado', small = false }: { label?: string; small?: boolean }) {
  return (
    <span
      className={
        'inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#F037A5] font-extrabold text-black ' + (small ? 'px-1.5 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]')
      }
    >
      <TicketIcon className={small ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
      {label}
    </span>
  );
}

/** Apuesta de una categoría: quién crees que gana (independiente de tu voto). */
export function useCategoryBet(categoryId: number, initial: number | null) {
  return useBet('category', categoryId, initial);
}

/** Apuesta (categoría o pregunta de número). Se puede cambiar hasta que empiece la fiesta. */
export function useBet(targetKind: 'category' | 'question', targetId: number, initial: number | null, onChange?: (v: number | null) => void) {
  const [bet, setBet] = useState<number | null>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function placeBet(id: number | null) {
    setBusy(true);
    setError(null);
    const previous = bet;
    setBet(id);
    try {
      if (id === null) await api('/api/bets', { method: 'DELETE', body: { targetKind, targetId } });
      else await api('/api/bets', { body: { targetKind, targetId, choice: id } });
      onChange?.(id);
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
  hint = `Toca “Apostar” en un candidato. Si aciertas, +${POINTS.bet} puntos en la fiesta.`,
  prefix = 'Crees que gana',
  question = '¿Quién crees que gana?',
}: {
  option: Pick<OptionItem, 'label' | 'imageUrl' | 'memberEmoji' | 'memberColor' | 'memberPhoto'> | undefined;
  prefix?: string;
  question?: string;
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
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[12px] border-2 border-dashed border-[#F037A5]/60 text-[#F037A5]">
          <TicketIcon className="h-6 w-6" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1 text-xs font-extrabold uppercase tracking-widest text-[#F037A5]">
          <TicketIcon /> Tu apuesta
        </p>
        <p className="truncate text-sm font-bold">
          {option ? `${prefix} ${option.label}` : betsOpen ? question : 'No apostaste'}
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

/** Botón de apuesta para UN candidato: deja claro que es una apuesta, no un voto. */
export function BetButton({
  option,
  bet,
  busy,
  onBet,
  small = false,
}: {
  option: OptionItem;
  bet: number | null;
  busy: boolean;
  onBet: (id: number) => void;
  small?: boolean;
}) {
  if (bet === option.id) return <BetTag label="Tu apuesta" />;
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => onBet(option.id)}
      className="inline-flex shrink-0 items-center gap-1 rounded-[10px] border-2 border-[#F037A5]/70 px-3 py-1.5 text-xs font-extrabold text-[#F037A5] transition active:scale-95 disabled:opacity-40"
    >
      <TicketIcon />
      {small ? 'Apostar' : `Apostar a que gana ${option.label}`}
    </button>
  );
}
