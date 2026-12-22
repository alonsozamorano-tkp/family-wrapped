'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { ProfileData, ProfileItem } from '@fw/shared';
import { BetPanel } from '@/components/BetPanel';
import { ImageUpload } from '@/components/ImageUpload';
import { BackLink, Badge, Button, cn, ErrorBox, Input, Loading, Notice } from '@/components/ui';
import { api, useApi } from '@/lib/client';

type Draft = Record<number, { num: string; text: string }>;

const fromItem = (q: ProfileItem) => ({
  num: q.myAnswer?.valueNum != null ? String(q.myAnswer.valueNum) : '',
  text: q.myAnswer?.valueText ?? '',
});

export default function MyDataPage() {
  const { data, error, reload } = useApi<ProfileData>('/api/profile');
  const [draft, setDraft] = useState<Draft>({});
  const [saved, setSaved] = useState<Draft>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    if (!data) return;
    const d: Draft = {};
    for (const q of data.questions) d[q.id] = fromItem(q);
    setDraft(d);
    setSaved(d);
  }, [data]);

  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  const set = (id: number, patch: Partial<{ num: string; text: string }>) => {
    setMessage(null);
    setDraft((d) => ({ ...d, [id]: { ...(d[id] ?? { num: '', text: '' }), ...patch } }));
  };
  const changed = data.questions.filter(
    (q) => !data.betsLocked && q.phase !== 'revealed' && (draft[q.id]?.num !== saved[q.id]?.num || draft[q.id]?.text !== saved[q.id]?.text),
  );
  const answered = data.questions.filter((q) => (saved[q.id]?.num ?? '') !== '' || (saved[q.id]?.text ?? '').trim() !== '').length;

  async function save() {
    setBusy(true);
    setMessage(null);
    try {
      await api('/api/profile', {
        method: 'PUT',
        body: {
          answers: changed.map((q) => {
            const d = draft[q.id]!;
            const n = d.num.replace(/[^\d.,]/g, '').replace(',', '.');
            return { questionId: q.id, valueNum: q.kind === 'number' && n !== '' ? Number(n) : null, valueText: q.kind === 'number' ? '' : d.text.trim() };
          }),
        },
      });
      setSaved(draft);
      setMessage({ text: '¡Guardado! 📋 Esto aparecerá en la fiesta.', ok: true });
    } catch (e) {
      setMessage({ text: (e as Error).message, ok: false });
    } finally {
      setBusy(false);
    }
  }

  const candidates = data.members.map((m) => ({ id: m.id, label: m.name, emoji: m.emoji, color: m.color, photo: m.photoUrl }));

  return (
    <main className="space-y-5 pb-20">
      <BackLink href="/inicio" />
      <header>
        <h1 className="text-3xl font-black tracking-tight">📋 Mi año en datos</h1>
        <p className="mt-2 text-sm text-white/60">
          Responde con la verdad (o casi 😏). En la fiesta se revelan los números y se juega a adivinar de quién es cada respuesta.
        </p>
        <div className="mt-3">
          <Badge tone={answered === data.questions.length ? 'green' : 'amber'}>
            {answered}/{data.questions.length} respondidas
          </Badge>
        </div>
      </header>

      <Link href="/musica" className="flex items-center justify-between rounded-2xl bg-gradient-to-r from-[#1ED760]/30 to-transparent p-4">
        <span>
          <span className="block font-extrabold">🎧 Mi año en música</span>
          <span className="text-sm text-white/60">Top artistas y canciones de tu Wrapped</span>
        </span>
        {data.musicDone ? <Badge tone="green">✓ Listo</Badge> : <Badge tone="amber">Pendiente</Badge>}
      </Link>

      {data.questions.map((q) => {
        const d = draft[q.id] ?? { num: '', text: '' };
        const open = !data.betsLocked && q.phase !== 'revealed';
        return (
          <section key={q.id} className="space-y-3 rounded-2xl bg-white/[0.06] p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="font-extrabold leading-tight">{q.prompt}</p>
              {!open && <Badge>{q.phase === 'revealed' ? 'Revelada' : 'Cerrada'}</Badge>}
            </div>

            {q.kind === 'number' && (
              <div className="flex items-center gap-2">
                <Input
                  inputMode="decimal"
                  disabled={!open}
                  value={d.num}
                  onChange={(e) => set(q.id, { num: e.target.value })}
                  placeholder="Tu número"
                  className="max-w-40"
                />
                {q.unit && <span className="text-sm text-white/50">{q.unit}</span>}
              </div>
            )}
            {q.kind === 'text' && (
              <Input disabled={!open} value={d.text} maxLength={200} onChange={(e) => set(q.id, { text: e.target.value })} placeholder="Tu respuesta" />
            )}
            {q.kind === 'photo' && (
              <ImageUpload value={d.text || null} disabled={!open} size={120} onChange={(url) => set(q.id, { text: url ?? '' })} />
            )}
            {q.kind === 'choice' && (
              <div className="flex flex-wrap gap-2">
                {q.choices.map((c) => (
                  <button
                    key={c}
                    disabled={!open}
                    onClick={() => set(q.id, { text: d.text === c ? '' : c })}
                    className={cn('rounded-[14px] px-4 py-2 text-sm font-bold transition', d.text === c ? 'fw-b-selected' : 'fw-b-secondary')}
                  >
                    {c}
                  </button>
                ))}
              </div>
            )}

            {q.kind === 'number' && q.phase !== 'revealed' && (
              <BetPanel
                targetKind="question"
                targetId={q.id}
                myBet={q.myBet}
                locked={data.betsLocked}
                candidates={candidates}
                title="¿Quién crees que tiene el número más alto?"
                compact
              />
            )}
          </section>
        );
      })}

      {message && <Notice tone={message.ok ? 'green' : 'red'}>{message.text}</Notice>}
      <div className="sticky bottom-4">
        <Button size="lg" className="w-full shadow-xl" disabled={busy || changed.length === 0} onClick={save}>
          {busy ? 'Guardando…' : changed.length ? `Guardar (${changed.length})` : 'Todo guardado ✓'}
        </Button>
      </div>
    </main>
  );
}
