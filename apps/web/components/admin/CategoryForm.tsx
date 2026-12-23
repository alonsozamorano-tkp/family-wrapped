'use client';

import { useState } from 'react';
import { CATEGORY_MODES, CATEGORY_SECTIONS, MODE_INFO, SECTION_INFO, type CategoryInput } from '@fw/shared';
import { Button, cn, Field, Input, Notice, Select, Textarea, Toggle } from '../ui';

export const EMPTY_CATEGORY: CategoryInput = {
  title: '',
  description: '',
  emoji: '🏆',
  section: 'awards',
  mode: 'vote',
  phase: 'voting',
  optionKind: 'member',
  membersCanNominate: false,
  maxNominations: 3,
  maxVotes: 1,
  allowSelfVote: false,
  allowComments: false,
  sortOrder: 0,
};

export function CategoryForm({
  initial,
  submitLabel,
  onSubmit,
  hasVotes,
}: {
  initial: CategoryInput;
  submitLabel: string;
  onSubmit: (value: CategoryInput) => Promise<void>;
  hasVotes?: boolean;
}) {
  const [v, setV] = useState<CategoryInput>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof CategoryInput>(key: K, value: CategoryInput[K]) => setV((s) => ({ ...s, [key]: value }));

  async function submit() {
    if (hasVotes && v.mode !== initial.mode && !confirm('Cambiar el modo borra los votos que ya existen. ¿Seguir?')) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit(v);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const family = v.section === 'family';

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-sm font-semibold text-white/80">Sección</p>
        <div className="grid gap-2 md:grid-cols-2">
          {CATEGORY_SECTIONS.map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() =>
                setV((x) => ({
                  ...x,
                  section: sec,
                  ...(sec === 'family'
                    ? { optionKind: 'member', membersCanNominate: false, mode: 'vote', maxVotes: 1, allowSelfVote: true, emoji: x.emoji === '🏆' ? '🤔' : x.emoji }
                    : {}),
                }))
              }
              className={cn('rounded-xl p-3 text-left transition', v.section === sec ? 'fw-b-selected' : 'fw-b-secondary')}
            >
              <span className="block font-bold">
                {SECTION_INFO[sec].emoji} {SECTION_INFO[sec].label}
              </span>
              <span className="block text-xs opacity-70">{SECTION_INFO[sec].help}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-[100px_1fr]">
        <Field label="Emoji">
          <Input value={v.emoji} onChange={(e) => set('emoji', e.target.value)} className="text-center text-2xl" maxLength={16} />
        </Field>
        <Field label="Título">
          <Input value={v.title} onChange={(e) => set('title', e.target.value)} maxLength={80} placeholder="Ej: El más chistoso del año" />
        </Field>
      </div>
      <Field label="Descripción">
        <Textarea value={v.description} onChange={(e) => set('description', e.target.value)} maxLength={400} />
      </Field>

      {family && (
        <p className="rounded-xl bg-white/5 px-4 py-3 text-sm text-white/60">
          Toda la familia queda como candidata automáticamente. Cada persona elige a una (se puede elegir a sí misma).
        </p>
      )}

      <div className={family ? 'hidden' : ''}>
        <p className="mb-2 text-sm font-semibold text-white/80">Modo de votación</p>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {CATEGORY_MODES.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => set('mode', m)}
              className={cn(
                'rounded-xl p-3 text-left transition',
                v.mode === m ? 'fw-b-selected' : 'fw-b-secondary',
              )}
            >
              <span className="text-2xl">{MODE_INFO[m].emoji}</span>
              <span className="block font-bold">{MODE_INFO[m].label}</span>
              <span className="block text-xs opacity-70">{MODE_INFO[m].help}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Field
          label="Candidatos"
          hint={
            v.optionKind === 'member'
              ? 'Toda la familia queda como candidata automáticamente (sin nominaciones).'
              : 'La familia nomina cosas (nombre y foto, sin límite) antes de la fiesta; tú también puedes agregar opciones.'
          }
        >
          <Select
            disabled={family}
            value={v.optionKind}
            onChange={(e) => {
              const kind = e.target.value as CategoryInput['optionKind'];
              setV((x) => ({ ...x, optionKind: kind, membersCanNominate: kind === 'text' }));
            }}
          >
            <option value="member">Integrantes de la familia</option>
            <option value="text">Cosas que nomina la familia (texto, con foto opcional)</option>
          </Select>
        </Field>
        {v.optionKind === 'text' && (
          <Field label="Cómo se nomina" hint="Con búsqueda, la familia elige de un catálogo oficial (con imagen) y no se repiten.">
            <Select
              disabled={family}
              value={v.mediaKind ?? ''}
              onChange={(e) => setV((x) => ({ ...x, mediaKind: (e.target.value || null) as CategoryInput['mediaKind'] }))}
            >
              <option value="">Nombre y foto</option>
              <option value="movie">Buscar películas (TMDB)</option>
              <option value="tv">Buscar series (TMDB)</option>
              <option value="game">Buscar videojuegos (IGDB)</option>
              <option value="track">Buscar canciones (Deezer)</option>
              <option value="artist">Buscar artistas (Deezer)</option>
            </Select>
          </Field>
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {v.optionKind === 'member' && (
          <Toggle
            checked={v.allowSelfVote}
            onChange={(x) => set('allowSelfVote', x)}
            label="Se puede votar por uno mismo"
          />
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {v.mode === 'vote' && !family && (
          <Field label="Votos por persona" hint="1 = elige solo un favorito">
            <Input type="number" min={1} max={20} value={v.maxVotes} onChange={(e) => set('maxVotes', Number(e.target.value) || 1)} />
          </Field>
        )}
        <Field label="Orden" hint="Menor aparece primero">
          <Input type="number" value={v.sortOrder} onChange={(e) => set('sortOrder', Number(e.target.value) || 0)} />
        </Field>
      </div>

      {error && <Notice tone="red">{error}</Notice>}
      <Button onClick={submit} disabled={busy || !v.title.trim()}>
        {busy ? 'Guardando…' : submitLabel}
      </Button>
    </div>
  );
}
