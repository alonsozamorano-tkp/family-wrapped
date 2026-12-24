'use client';

import { useEffect, useState } from 'react';
import {
  QUESTION_KIND_INFO,
  QUESTION_KINDS,
  QUESTION_SECTION_INFO,
  QUESTION_SECTIONS,
  type AdminQuestion,
  type MemberPublic,
  type ProfileAnswer,
  type ProfileQuestionInput,
  type QuestionKind,
  type QuestionSection,
} from '@fw/shared';
import { Avatar } from '@/components/Avatar';
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, Notice, Select, Toggle } from '@/components/ui';
import { api, useApi } from '@/lib/client';

const EMPTY: ProfileQuestionInput = { prompt: '', kind: 'number', unit: '', choices: [], phase: 'open', sortOrder: 0, section: 'fun', clue: '', inParty: true };

interface Detail {
  question: AdminQuestion;
  answers: ProfileAnswer[];
  members: MemberPublic[];
  bets: { memberId: number; choice: number }[];
}

function Answers({ id }: { id: number }) {
  const { data } = useApi<Detail>(`/api/admin/questions/${id}`, { loginPath: '/admin/login' });
  if (!data) return <Loading />;
  const byId = new Map(data.members.map((m) => [m.id, m]));
  const rows = [...data.answers].sort((a, b) => (b.valueNum ?? 0) - (a.valueNum ?? 0));
  return (
    <div className="space-y-1 pt-2">
      {rows.map((a) => {
        const m = byId.get(a.memberId);
        return (
          <div key={a.memberId} className="flex items-center gap-2 text-sm">
            <Avatar emoji={m?.emoji} color={m?.color} photo={m?.photoUrl} size={24} />
            <span className="w-40 truncate font-semibold">{m?.name}</span>
            {data.question.kind === 'photo' ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={a.valueText} alt="" className="h-16 w-16 rounded-lg object-cover" />
            ) : (
              <span className="text-white/70">{a.valueNum ?? a.valueText}</span>
            )}
          </div>
        );
      })}
      {rows.length === 0 && <p className="text-sm text-white/40">Sin respuestas todavía.</p>}
      {data.bets.length > 0 && (
        <p className="pt-2 text-xs text-white/50">
          🎰 Apuestas: {data.bets.map((b) => `${byId.get(b.memberId)?.name.split(' ')[0]} → ${byId.get(b.choice)?.name.split(' ')[0]}`).join(' · ')}
        </p>
      )}
    </div>
  );
}

function QuestionEditor({
  initial,
  submitLabel,
  onSubmit,
  numbersOnly,
}: {
  initial: ProfileQuestionInput;
  submitLabel: string;
  onSubmit: (v: ProfileQuestionInput) => Promise<void>;
  /** Mis números: siempre de número y nunca en la sección Yo */
  numbersOnly?: boolean;
}) {
  const [v, setV] = useState(numbersOnly ? { ...initial, kind: 'number' as const, section: initial.section === 'basic' ? ('year' as const) : initial.section } : initial);
  const [choicesText, setChoicesText] = useState(Array.isArray(initial.choices) ? initial.choices.join(', ') : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ ...v, choices: v.kind === 'choice' ? choicesText.split(',').map((c) => c.trim()).filter(Boolean) : [] });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-3">
      <Field label="Pregunta">
        <Input value={v.prompt} onChange={(e) => setV({ ...v, prompt: e.target.value })} placeholder="¿A cuántas fiestas fuiste este año?" maxLength={200} />
      </Field>
      <div className="grid gap-3 md:grid-cols-4">
        <Field label="Tipo" hint={numbersOnly ? 'En Mis números todas las respuestas son números.' : QUESTION_KIND_INFO[v.kind].help}>
          <Select value={v.kind} disabled={numbersOnly} onChange={(e) => setV({ ...v, kind: e.target.value as QuestionKind })}>
            {(numbersOnly ? (['number'] as const) : QUESTION_KINDS).map((k) => (
              <option key={k} value={k}>
                {QUESTION_KIND_INFO[k].label}
              </option>
            ))}
          </Select>
        </Field>
        {v.kind === 'number' && (
          <Field label="Unidad (opcional)">
            <Input value={v.unit} onChange={(e) => setV({ ...v, unit: e.target.value })} placeholder="fiestas" maxLength={30} />
          </Field>
        )}
        {v.kind === 'choice' && (
          <Field label="Opciones (separadas por coma)">
            <Input value={choicesText} onChange={(e) => setChoicesText(e.target.value)} placeholder="Sí, No, Tal vez" />
          </Field>
        )}
        <Field label="Orden">
          <Input type="number" value={v.sortOrder} onChange={(e) => setV({ ...v, sortOrder: Number(e.target.value) || 0 })} />
        </Field>
        <Field label="Sección" hint={QUESTION_SECTION_INFO[v.section].help}>
          <Select value={v.section} onChange={(e) => setV({ ...v, section: e.target.value as QuestionSection, inParty: e.target.value !== 'basic' })}>
            {QUESTION_SECTIONS.filter((s) => !numbersOnly || s !== 'basic').map((s) => (
              <option key={s} value={s}>
                {QUESTION_SECTION_INFO[s].label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Pista para “Adivina quién es” (opcional)" hint="Usa {} donde va la respuesta. Ej: Nació en {}">
          <Input value={v.clue} onChange={(e) => setV({ ...v, clue: e.target.value })} placeholder="Nació en {}" maxLength={120} disabled={v.kind === 'photo'} />
        </Field>
        <Toggle checked={v.inParty} onChange={(x) => setV({ ...v, inParty: x })} label="Se revela en la fiesta" hint="Si no, solo sirve de pista y de dato del perfil" />
      </div>
      {error && <Notice tone="red">{error}</Notice>}
      <Button onClick={submit} disabled={busy || !v.prompt.trim()}>
        {busy ? 'Guardando…' : submitLabel}
      </Button>
    </div>
  );
}

/** scope: "basic" = preguntas de Yo; "numbers" = Mis números del 2026 (mi año + entretenido). */
export function QuestionsAdmin({ scope }: { scope: 'basic' | 'numbers' }) {
  const res = useApi<AdminQuestion[]>('/api/admin/questions', { loginPath: '/admin/login' });
  const { error, reload } = res;
  // Solo las de esta pestaña (y nunca las de PRUEBA, que se manejan en Control fiesta)
  const data = res.data?.filter((q) => (scope === 'basic' ? q.section === 'basic' : q.section !== 'basic') && !q.isDemo);
  const [creating, setCreating] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(null), 5000);
    return () => clearTimeout(t);
  }, [saved]);
  const [editing, setEditing] = useState<number | null>(null);
  const [showing, setShowing] = useState<number | null>(null);

  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  async function remove(q: AdminQuestion) {
    if (!confirm(`¿Borrar "${q.prompt}" con sus ${q.answerCount} respuestas?`)) return;
    await api(`/api/admin/questions/${q.id}`, { method: 'DELETE' });
    await reload();
  }

  return (
    <main className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-black">{scope === 'basic' ? 'Preguntas de Yo' : 'Preguntas de Mis números'}</h1>
        <Button onClick={() => setCreating((x) => !x)} variant={creating ? 'secondary' : 'primary'}>
          {creating ? 'Cancelar' : '+ Nueva pregunta'}
        </Button>
      </div>
      {saved && <Notice tone="green">✓ {saved}</Notice>}
      <p className="text-sm text-white/50">
        {scope === 'basic'
          ? 'Datos personales que cada uno completa en “Yo” (dónde nació, cumpleaños…). Con pista, se usan en “Adivina quién es”.'
          : 'Tarjetas de “Mis números del 2026”. En las de número se apuesta quién tiene el valor más alto; las marcadas para la fiesta se revelan en Control fiesta.'}
      </p>

      {creating && (
        <Card>
          <QuestionEditor
            initial={{ ...EMPTY, sortOrder: data.length + 1, ...(scope === 'basic' ? { section: 'basic' as const, inParty: false, kind: 'text' as const } : {}) }}
            submitLabel="Crear pregunta"
            numbersOnly={scope === 'numbers'}
            onSubmit={async (v) => {
              await api('/api/admin/questions', { body: v });
              setCreating(false);
              await reload();
              setSaved(`Pregunta creada: “${v.prompt}”`);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </Card>
      )}

      <div className="space-y-2">
        {data.map((q) => (
          <Card key={q.id} className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="min-w-0 flex-1 font-bold">{q.prompt}</span>
              <Badge>{QUESTION_SECTION_INFO[q.section].label}</Badge>
              <Badge>{QUESTION_KIND_INFO[q.kind].label}</Badge>
              {q.clue && <Badge tone="blue">Pista</Badge>}
              {!q.inParty && <Badge>No se revela</Badge>}
              {q.phase === 'revealed' && <Badge tone="blue">Revelada</Badge>}
              <span className="text-sm text-white/60">
                {q.answerCount} resp.{q.kind === 'number' ? ` · 🎰 ${q.betCount}` : ''}
              </span>
              <Button size="sm" variant="secondary" onClick={() => setShowing(showing === q.id ? null : q.id)}>
                {showing === q.id ? 'Ocultar' : 'Respuestas'}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setEditing(editing === q.id ? null : q.id)}>
                Editar
              </Button>
              <Button size="sm" variant="danger" onClick={() => remove(q)}>
                Borrar
              </Button>
            </div>
            {editing === q.id && (
              <QuestionEditor
                initial={{ prompt: q.prompt, kind: q.kind, unit: q.unit, choices: q.choices, phase: q.phase, sortOrder: q.sortOrder, section: q.section, clue: q.clue, inParty: q.inParty }}
                numbersOnly={scope === 'numbers'}
                submitLabel="Guardar"
                onSubmit={async (v) => {
                  await api(`/api/admin/questions/${q.id}`, { method: 'PATCH', body: v });
                  setEditing(null);
                  await reload();
                  setSaved('Cambios guardados');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}
            {showing === q.id && <Answers id={q.id} />}
          </Card>
        ))}
        {data.length === 0 && <p className="text-white/50">No hay preguntas.</p>}
      </div>
    </main>
  );
}
