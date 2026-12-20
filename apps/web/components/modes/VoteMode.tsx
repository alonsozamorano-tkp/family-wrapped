'use client';

import { useState } from 'react';
import { canVoteFor } from '@fw/shared';
import { api } from '@/lib/client';
import { OptionVisual } from '../Avatar';
import { Button, cn, Notice } from '../ui';
import type { ModeProps } from './types';

export function VoteMode({ category, options, myVotes, meId, onSaved }: ModeProps) {
  const [selected, setSelected] = useState<number[]>(() => myVotes.map((v) => v.optionId));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const max = category.maxVotes;
  const savedIds = myVotes.map((v) => v.optionId).sort().join(',');
  const dirty = [...selected].sort().join(',') !== savedIds;

  function toggle(id: number) {
    setMessage(null);
    setSelected((s) => {
      if (s.includes(id)) return s.filter((x) => x !== id);
      if (max === 1) return [id];
      return s.length >= max ? s : [...s, id];
    });
  }

  async function save() {
    setSaving(true);
    try {
      await api(`/api/categories/${category.id}/votes`, { body: { optionIds: selected } });
      setMessage({ text: '¡Voto guardado! Puedes cambiarlo mientras la votación siga abierta.', ok: true });
      onSaved();
    } catch (e) {
      setMessage({ text: (e as Error).message, ok: false });
    } finally {
      setSaving(false);
    }
  }

  if (options.length === 0) return <p className="text-white/50">Todavía no hay opciones.</p>;

  return (
    <div className="space-y-4">
      <p className="text-sm text-white/60">
        {max === 1 ? 'Elige una opción.' : `Elige hasta ${max} opciones (${selected.length}/${max}).`}
      </p>
      <div className="grid grid-cols-2 gap-3">
        {options.map((o) => {
          const allowed = canVoteFor(category, o, meId);
          const active = selected.includes(o.id);
          return (
            <button
              key={o.id}
              disabled={!allowed}
              onClick={() => toggle(o.id)}
              className={cn(
                'relative flex flex-col items-center gap-2 rounded-2xl p-4 text-center transition active:scale-95',
                active ? 'bg-[#1db954] text-black' : 'bg-white/[0.06] hover:bg-white/10',
                !allowed && 'opacity-30',
              )}
            >
              <OptionVisual option={o} size={64} />
              <span className="line-clamp-2 text-sm font-bold">{o.label}</span>
              {o.description && <span className="line-clamp-2 text-xs opacity-70">{o.description}</span>}
              {!allowed && <span className="text-[10px]">No puedes votar por ti</span>}
              {active && <span className="absolute right-2 top-2 text-lg">✓</span>}
            </button>
          );
        })}
      </div>
      {message && <Notice tone={message.ok ? 'green' : 'red'}>{message.text}</Notice>}
      <div className="sticky bottom-4">
        <Button className="w-full shadow-xl" size="lg" disabled={!selected.length || saving || !dirty} onClick={save}>
          {saving ? 'Guardando…' : myVotes.length ? (dirty ? 'Cambiar mi voto' : 'Voto guardado ✓') : 'Votar'}
        </Button>
      </div>
    </div>
  );
}
