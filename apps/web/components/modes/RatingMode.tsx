'use client';

import { useMemo, useState } from 'react';
import { canVoteFor } from '@fw/shared';
import { api } from '@/lib/client';
import { OptionVisual } from '../Avatar';
import { Notice } from '../ui';
import type { ModeProps } from './types';

export function RatingMode({ category, options, myVotes, meId, renderBet }: ModeProps) {
  // Primero las que faltan por calificar (según lo guardado al abrir, para que no salten al tocar estrellas).
  const eligible = useMemo(() => {
    const rated = new Set(myVotes.map((v) => v.optionId));
    const list = options.filter((o) => canVoteFor(category, o, meId));
    return [...list.filter((o) => !rated.has(o.id)), ...list.filter((o) => rated.has(o.id))];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options, category, meId]);
  const [ratings, setRatings] = useState<Map<number, number>>(() => new Map(myVotes.map((v) => [v.optionId, v.value])));
  const [error, setError] = useState<string | null>(null);

  async function rate(optionId: number, value: number) {
    const previous = ratings.get(optionId);
    setRatings((m) => new Map(m).set(optionId, value));
    try {
      await api(`/api/categories/${category.id}/votes`, { body: { optionId, value } });
      setError(null);
    } catch (e) {
      setError((e as Error).message);
      setRatings((m) => {
        const n = new Map(m);
        if (previous === undefined) n.delete(optionId);
        else n.set(optionId, previous);
        return n;
      });
    }
  }

  if (eligible.length === 0) return <p className="text-white/50">Todavía no hay opciones.</p>;
  const done = eligible.filter((o) => ratings.has(o.id)).length;

  return (
    <div className="space-y-3">
      <p className="text-sm text-white/60">
        Calificadas: {done} de {eligible.length}. Se guarda al tocar las estrellas.
      </p>
      {eligible.map((o) => {
        const value = ratings.get(o.id) ?? 0;
        return (
          <div key={o.id} className="flex items-center gap-3 rounded-2xl bg-white/[0.06] p-3">
            <OptionVisual option={o} size={48} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{o.label}</p>
              <div className="mt-1 flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    aria-label={`${n} estrellas`}
                    onClick={() => rate(o.id, n)}
                    className="text-2xl leading-none transition active:scale-125"
                    style={{ filter: n <= value ? 'none' : 'grayscale(1) opacity(0.3)' }}
                  >
                    ⭐
                  </button>
                ))}
              </div>
            </div>
            {renderBet?.(o, true)}
          </div>
        );
      })}
      {done === eligible.length && <Notice>¡Calificaste todo! Puedes cambiar tus estrellas hasta que cierre.</Notice>}
      {error && <Notice tone="red">{error}</Notice>}
    </div>
  );
}
