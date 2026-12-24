'use client';

import { useMemo, useState } from 'react';
import { canVoteFor } from '@fw/shared';
import { api } from '@/lib/client';
import { medal } from '@/lib/format';
import { OptionVisual } from '../Avatar';
import { Button, Notice } from '../ui';
import { MyReactionBadge, useNominationPreview } from '../NominationPreview';
import type { ModeProps } from './types';

export function RankingMode({ category, options, myVotes, meId, onSaved, renderBet }: ModeProps) {
  const eligible = useMemo(() => options.filter((o) => canVoteFor(category, o, meId)), [options, category, meId]);
  const byId = useMemo(() => new Map(eligible.map((o) => [o.id, o])), [eligible]);

  const [order, setOrder] = useState<number[]>(() => {
    const pos = new Map(myVotes.map((v) => [v.optionId, v.value]));
    return [...eligible].sort((a, b) => (pos.get(a.id) ?? 999) - (pos.get(b.id) ?? 999)).map((o) => o.id);
  });
  const [saving, setSaving] = useState(false);
  const [touched, setTouched] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const preview = useNominationPreview();

  // Si el admin agrega o quita opciones mientras votas, la lista se ajusta sola.
  const ids = [...order.filter((id) => byId.has(id)), ...eligible.filter((o) => !order.includes(o.id)).map((o) => o.id)];

  function move(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= ids.length) return;
    const next = [...ids];
    [next[index], next[target]] = [next[target]!, next[index]!];
    setOrder(next);
    setTouched(true);
    setMessage(null);
  }

  async function save() {
    setSaving(true);
    try {
      await api(`/api/categories/${category.id}/votes`, { body: { optionIds: ids } });
      setMessage({ text: '¡Ranking guardado!', ok: true });
      setTouched(false);
      onSaved();
    } catch (e) {
      setMessage({ text: (e as Error).message, ok: false });
    } finally {
      setSaving(false);
    }
  }

  if (eligible.length < 2) return <p className="text-white/50">Se necesitan al menos 2 opciones para ordenar.</p>;

  return (
    <div className="space-y-4">
      <p className="text-sm text-white/60">Usa las flechas: arriba lo mejor, abajo lo peor. Toca una opción para verla en grande.</p>
      <ol className="space-y-2">
        {ids.map((id, i) => {
          const o = byId.get(id)!;
          return (
            <li
              key={id}
              className="flex cursor-pointer items-center gap-3 rounded-2xl bg-white/[0.06] p-3"
              onClick={(e) => {
                if (!(e.target as HTMLElement).closest('button, a, input')) preview.open(o);
              }}
            >
              <span className="w-8 text-center text-lg font-black">{i < 3 ? medal(i + 1) : i + 1}</span>
              <OptionVisual option={o} size={44} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 font-bold">
                  <span className="truncate">{o.label}</span>
                  <MyReactionBadge optionId={o.id} />
                </span>
                {o.description && <span className="block truncate text-xs text-white/50">{o.description}</span>}
                {renderBet && <span className="mt-1.5 block">{renderBet(o, true)}</span>}
              </span>
              <span className="flex flex-col gap-1">
                <button
                  aria-label="Subir"
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                  className="rounded-lg bg-white/10 px-3 py-1 disabled:opacity-20"
                >
                  ▲
                </button>
                <button
                  aria-label="Bajar"
                  disabled={i === ids.length - 1}
                  onClick={() => move(i, 1)}
                  className="rounded-lg bg-white/10 px-3 py-1 disabled:opacity-20"
                >
                  ▼
                </button>
              </span>
            </li>
          );
        })}
      </ol>
      {message && <Notice tone={message.ok ? 'green' : 'red'}>{message.text}</Notice>}
      <div className="sticky bottom-4">
        <Button className="w-full shadow-xl" size="lg" disabled={saving || (!touched && myVotes.length > 0)} onClick={save}>
          {saving ? 'Guardando…' : myVotes.length && !touched ? 'Ranking guardado ✓' : 'Guardar mi ranking'}
        </Button>
      </div>
    </div>
  );
}
