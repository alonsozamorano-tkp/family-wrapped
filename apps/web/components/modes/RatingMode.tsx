'use client';

import { useMemo, useState } from 'react';
import { canVoteFor, type OptionItem } from '@fw/shared';
import { api } from '@/lib/client';
import { OptionVisual } from '../Avatar';
import { MyReactionBadge, useNominationPreview } from '../NominationPreview';
import { Notice } from '../ui';
import type { ModeProps } from './types';

function Stars({ value, onRate, size = 'text-2xl' }: { value: number; onRate: (n: number) => void; size?: string }) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          aria-label={`${n} estrellas`}
          onClick={() => onRate(n)}
          className={`${size} leading-none transition active:scale-125`}
          style={{ filter: n <= value ? 'none' : 'grayscale(1) opacity(0.3)' }}
        >
          ⭐
        </button>
      ))}
    </div>
  );
}

/** Estrellas dentro de la vista grande (con su propio estado, para que se vean al tocarlas). */
function PreviewStars({ initial, onRate }: { initial: number; onRate: (n: number) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <Stars
      value={value}
      size="text-4xl"
      onRate={(n) => {
        setValue(n);
        onRate(n);
      }}
    />
  );
}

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
  const preview = useNominationPreview();
  const view = (o: OptionItem) => preview.open(o, (x) => <PreviewStars initial={ratings.get(x.id) ?? 0} onRate={(n) => rate(x.id, n)} />);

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
        Calificadas: {done} de {eligible.length}. Se guarda al tocar las estrellas. Toca una opción para verla en grande.
      </p>
      {eligible.map((o) => {
        const value = ratings.get(o.id) ?? 0;
        return (
          <div
            key={o.id}
            className="flex cursor-pointer items-center gap-3 rounded-2xl bg-white/[0.06] p-3"
            onClick={(e) => {
              if (!(e.target as HTMLElement).closest('button, a, input')) view(o);
            }}
          >
            <button type="button" aria-label={`Ver ${o.label} en grande`} onClick={() => view(o)} className="shrink-0 transition active:scale-95">
              <OptionVisual option={o} size={56} />
            </button>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 truncate font-bold">
                <span className="truncate">{o.label}</span>
                <MyReactionBadge optionId={o.id} />
              </p>
              <div className="mt-1">
                <Stars value={value} onRate={(n) => rate(o.id, n)} />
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
