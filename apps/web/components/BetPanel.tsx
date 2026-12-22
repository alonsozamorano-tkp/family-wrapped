'use client';

import { useState } from 'react';
import { api } from '@/lib/client';
import { Avatar } from './Avatar';
import { Button, cn, Notice } from './ui';

export interface BetCandidate {
  /** id que se envía como apuesta (opción de la categoría o integrante) */
  id: number;
  label: string;
  emoji?: string | null;
  color?: string | null;
  imageUrl?: string | null;
  /** foto de perfil, si el candidato es un integrante */
  photo?: string | null;
}

/**
 * Botón "Apostar": elige quién crees que gana. Se puede cambiar hasta que se libera la fiesta.
 * targetKind 'category' → candidatos = opciones; 'question' → candidatos = integrantes.
 */
export function BetPanel({
  targetKind,
  targetId,
  candidates,
  myBet,
  locked,
  title = '¿Quién crees que gana?',
  onChange,
  compact = false,
}: {
  targetKind: 'category' | 'question';
  targetId: number;
  candidates: BetCandidate[];
  myBet: number | null;
  locked: boolean;
  title?: string;
  onChange?: (choice: number | null) => void;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [bet, setBet] = useState<number | null>(myBet);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const current = candidates.find((c) => c.id === bet);

  async function choose(id: number) {
    setBusy(true);
    setError(null);
    const previous = bet;
    setBet(id);
    try {
      await api('/api/bets', { body: { targetKind, targetId, choice: id } });
      setOpen(false);
      onChange?.(id);
    } catch (e) {
      setBet(previous);
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function clear() {
    setBusy(true);
    try {
      await api('/api/bets', { method: 'DELETE', body: { targetKind, targetId } });
      setBet(null);
      setOpen(false);
      onChange?.(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (candidates.length === 0) {
    return compact ? null : <p className="text-xs text-white/40">🎰 Podrás apostar cuando haya candidatos.</p>;
  }

  return (
    <div className={cn('rounded-2xl border border-amber-300/20 bg-amber-300/[0.06]', compact ? 'p-3' : 'p-4')}>
      <div className="flex items-center gap-3">
        <span className="text-2xl">🎰</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-extrabold text-amber-200">{title}</p>
          <p className="truncate text-xs text-white/60">
            {current ? (
              <>
                Apostaste por <b className="text-white">{current.label}</b>
                {locked ? ' · cerrada' : ''}
              </>
            ) : locked ? (
              'Las apuestas se cerraron'
            ) : (
              'Acierta y suma 1 punto en la fiesta'
            )}
          </p>
        </div>
        {!locked && (
          <Button size="sm" variant={current ? 'secondary' : 'primary'} className={current ? '' : '!bg-amber-300 !text-black'} onClick={() => setOpen((x) => !x)}>
            {open ? 'Cerrar' : current ? 'Cambiar' : 'Apostar'}
          </Button>
        )}
      </div>

      {open && !locked && (
        <div className="mt-3 space-y-3">
          <p className="text-xs text-white/55">Elige quién crees que gana (esto no es tu voto):</p>
          <div className="grid grid-cols-2 gap-2">
            {candidates.map((c) => (
              <button
                key={c.id}
                disabled={busy}
                onClick={() => choose(c.id)}
                className={cn(
                  'flex items-center gap-2 rounded-[14px] p-2 text-left text-sm font-bold transition active:scale-95',
                  bet === c.id ? 'fw-b-selected' : 'fw-b-secondary',
                )}
              >
                {c.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.imageUrl} alt="" className="h-10 w-10 shrink-0 rounded-[10px] object-cover" />
                ) : (
                  <Avatar emoji={c.emoji} color={c.color} photo={c.photo} name={c.label} size={40} />
                )}
                <span className="line-clamp-2 min-w-0 leading-tight">{c.label}</span>
              </button>
            ))}
          </div>
          {bet !== null && (
            <button onClick={clear} disabled={busy} className="text-xs text-white/50 underline">
              Quitar mi apuesta
            </button>
          )}
        </div>
      )}
      {error && (
        <div className="mt-2">
          <Notice tone="red">{error}</Notice>
        </div>
      )}
    </div>
  );
}
