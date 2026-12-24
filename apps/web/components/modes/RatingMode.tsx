'use client';

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { canVoteFor, type OptionItem } from '@fw/shared';
import { api } from '@/lib/client';
import { OptionVisual } from '../Avatar';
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

/** Vista grande de una opción: la foto completa (sin recortar), su nombre y las estrellas. */
function OptionViewer({ option, value, onRate, onClose }: { option: OptionItem; value: number; onRate: (n: number) => void; onClose: () => void }) {
  const pic = option.imageUrl ?? option.memberPhoto ?? null;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-4 bg-black/92 p-4 backdrop-blur" onClick={onClose}>
      <button type="button" aria-label="Cerrar" className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-xl font-black" onClick={onClose}>
        ✕
      </button>
      <div className="anim-pop flex max-h-[70dvh] w-full max-w-lg items-center justify-center" onClick={(e) => e.stopPropagation()}>
        {pic ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={pic} alt={option.label} className="max-h-[70dvh] max-w-full rounded-[18px] object-contain shadow-2xl" />
        ) : (
          <OptionVisual option={option} size={220} />
        )}
      </div>
      <div className="w-full max-w-lg space-y-2 text-center" onClick={(e) => e.stopPropagation()}>
        <p className="text-2xl font-black">{option.label}</p>
        {option.description && <p className="text-sm text-white/60">{option.description}</p>}
        <div className="flex justify-center">
          <Stars value={value} onRate={onRate} size="text-4xl" />
        </div>
      </div>
    </div>,
    document.body,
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
  const [viewing, setViewing] = useState<OptionItem | null>(null);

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
        Calificadas: {done} de {eligible.length}. Se guarda al tocar las estrellas. Toca una foto para verla en grande.
      </p>
      {eligible.map((o) => {
        const value = ratings.get(o.id) ?? 0;
        return (
          <div key={o.id} className="flex items-center gap-3 rounded-2xl bg-white/[0.06] p-3">
            <button type="button" aria-label={`Ver ${o.label} en grande`} onClick={() => setViewing(o)} className="shrink-0 transition active:scale-95">
              <OptionVisual option={o} size={56} />
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{o.label}</p>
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
      {viewing && (
        <OptionViewer option={viewing} value={ratings.get(viewing.id) ?? 0} onRate={(n) => rate(viewing.id, n)} onClose={() => setViewing(null)} />
      )}
    </div>
  );
}
