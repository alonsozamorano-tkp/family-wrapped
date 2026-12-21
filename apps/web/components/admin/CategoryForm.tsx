'use client';

import { useState } from 'react';
import { CATEGORY_MODES, CATEGORY_PHASES, CATEGORY_SECTIONS, MODE_INFO, PHASE_INFO, SECTION_INFO, type CategoryInput } from '@fw/shared';
import { Button, cn, Field, Input, Notice, Select, Textarea, Toggle } from '../ui';

export const EMPTY_CATEGORY: CategoryInput = {
  title: '',
  description: '',
  emoji: '🏆',
  section: 'awards',
  mode: 'vote',
  phase: 'draft',
  optionKind: 'member',
  membersCanNominate: true,
  maxNominations: 3,
  maxVotes: 1,
  allowSelfVote: false,
  allowComments: true,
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
              className={cn('rounded-xl p-3 text-left transition', v.section === sec ? 'bg-[#1db954] text-black' : 'bg-white/5 hover:bg-white/10')}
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
                v.mode === m ? 'bg-[#1db954] text-black' : 'bg-white/5 hover:bg-white/10',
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
        <Field label="Fase" hint={PHASE_INFO[v.phase].help}>
          <Select value={v.phase} onChange={(e) => set('phase', e.target.value as CategoryInput['phase'])}>
            {CATEGORY_PHASES.map((p) => (
              <option key={p} value={p}>
                {PHASE_INFO[p].label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={family ? 'Candidatos' : '¿Qué se nomina?'}>
          <Select disabled={family} value={v.optionKind} onChange={(e) => set('optionKind', e.target.value as CategoryInput['optionKind'])}>
            <option value="member">Integrantes de la familia</option>
            <option value="text">Cosas (texto libre, con foto opcional)</option>
          </Select>
        </Field>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {!family && (
        <Toggle
          checked={v.membersCanNominate}
          onChange={(x) => set('membersCanNominate', x)}
          label="La familia puede nominar"
          hint="Si no, solo tú agregas las opciones"
        />
        )}
        <Toggle checked={v.allowComments} onChange={(x) => set('allowComments', x)} label="Permitir comentarios" />
        {v.optionKind === 'member' && (
          <Toggle
            checked={v.allowSelfVote}
            onChange={(x) => set('allowSelfVote', x)}
            label="Se puede votar por uno mismo"
          />
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {v.membersCanNominate && !family && (
          <Field label="Nominaciones por persona">
            <Input type="number" min={1} max={20} value={v.maxNominations} onChange={(e) => set('maxNominations', Number(e.target.value) || 1)} />
          </Field>
        )}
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
