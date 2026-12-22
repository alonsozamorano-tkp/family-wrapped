'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { QUESTION_SECTION_INFO, QUESTION_SECTIONS, type MemberPhotoItem, type ProfileData, type ProfileItem, type QuestionSection } from '@fw/shared';
import { Avatar } from '@/components/Avatar';
import { BetPanel } from '@/components/BetPanel';
import { TitleLabel } from '@/components/CategoryCard';
import { ImageUpload } from '@/components/ImageUpload';
import { MusicForm } from '@/components/MusicForm';
import { PhotoGallery } from '@/components/PhotoGallery';
import { BackLink, Badge, Button, cn, ErrorBox, Input, Loading, Notice } from '@/components/ui';
import { api, useApi } from '@/lib/client';

type Draft = Record<number, { num: string; text: string }>;
type Photos = { photos: MemberPhotoItem[]; max: number };

const fromItem = (q: ProfileItem) => ({
  num: q.myAnswer?.valueNum != null ? String(q.myAnswer.valueNum) : '',
  text: q.myAnswer?.valueText ?? '',
});

function Block({ id, title, help, children }: { id?: string; title: string; help?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-4 space-y-3">
      <span className="-ml-1 flex">
        <TitleLabel size="lg">{title}</TitleLabel>
      </span>
      {help && <p className="text-sm text-white/55">{help}</p>}
      {children}
    </section>
  );
}

export default function YoPage() {
  const router = useRouter();
  const { data, error, reload } = useApi<ProfileData>('/api/profile');
  const gallery = useApi<Photos>('/api/me/photos');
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
    // Llegó desde una recomendación (/yo#q-12): bajamos hasta esa pregunta.
    const hash = window.location.hash.slice(1);
    if (hash) setTimeout(() => document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
  }, [data]);

  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  const set = (id: number, patch: Partial<{ num: string; text: string }>) => {
    setMessage(null);
    setDraft((d) => ({ ...d, [id]: { ...(d[id] ?? { num: '', text: '' }), ...patch } }));
  };
  const editable = (q: ProfileItem) => !data.betsLocked && q.phase !== 'revealed';
  const changed = data.questions.filter(
    (q) => editable(q) && (draft[q.id]?.num !== saved[q.id]?.num || draft[q.id]?.text !== saved[q.id]?.text),
  );
  const candidates = data.members.map((m) => ({ id: m.id, label: m.name, emoji: m.emoji, color: m.color, photo: m.photoUrl }));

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
      setMessage({ text: '¡Guardado!', ok: true });
    } catch (e) {
      setMessage({ text: (e as Error).message, ok: false });
    } finally {
      setBusy(false);
    }
  }

  async function addPhoto(url: string) {
    gallery.setData(await api<Photos>('/api/me/photos', { body: { url } }));
  }
  async function removePhoto(id: number) {
    gallery.setData(await api<Photos>(`/api/me/photos?id=${id}`, { method: 'DELETE' }));
  }
  async function logout() {
    if (!confirm('¿Cerrar sesión en este celular?')) return;
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    router.replace('/entrar');
    router.refresh();
  }

  const question = (q: ProfileItem) => {
    const d = draft[q.id] ?? { num: '', text: '' };
    const open = editable(q);
    return (
      <div key={q.id} id={`q-${q.id}`} className="scroll-mt-24 space-y-3 rounded-[20px] bg-[#121212] p-4">
        <div className="flex items-start justify-between gap-2">
          <p className="font-extrabold leading-tight">{q.prompt}</p>
          {!open && <Badge>{q.phase === 'revealed' ? 'Revelada' : 'Cerrada'}</Badge>}
        </div>
        {q.kind === 'number' && (
          <div className="flex items-center gap-2">
            <Input inputMode="decimal" disabled={!open} value={d.num} onChange={(e) => set(q.id, { num: e.target.value })} placeholder="Tu número" className="max-w-40" />
            {q.unit && <span className="text-sm text-white/50">{q.unit}</span>}
          </div>
        )}
        {q.kind === 'text' && <Input disabled={!open} value={d.text} maxLength={200} onChange={(e) => set(q.id, { text: e.target.value })} placeholder="Tu respuesta" />}
        {q.kind === 'date' && <Input type="date" disabled={!open} value={d.text} onChange={(e) => set(q.id, { text: e.target.value })} className="max-w-48" />}
        {q.kind === 'photo' && <ImageUpload value={d.text || null} disabled={!open} size={120} onChange={(url) => set(q.id, { text: url ?? '' })} />}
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
        {q.kind === 'number' && q.inParty && q.phase !== 'revealed' && (
          <BetPanel targetKind="question" targetId={q.id} myBet={q.myBet} locked={data.betsLocked} candidates={candidates} title="¿Quién crees que tiene el número más alto?" compact />
        )}
      </div>
    );
  };

  // Primero lo que falta responder y al final lo ya respondido (según lo que había al abrir la página,
  // para que las preguntas no salten de lugar mientras escribes).
  const answeredAtLoad = (q: ProfileItem) => !!q.myAnswer && (q.myAnswer.valueNum !== null || q.myAnswer.valueText.trim() !== '');
  const bySection = (s: QuestionSection) => {
    const list = data.questions.filter((q) => q.section === s);
    return [...list.filter((q) => !answeredAtLoad(q)), ...list.filter((q) => answeredAtLoad(q))];
  };
  const first = gallery.data?.photos[0]?.url ?? data.me.photoUrl;

  return (
    <main className="space-y-8 pb-24">
      <BackLink href="/inicio" />
      <header className="flex items-center gap-4">
        <Avatar emoji={data.me.emoji} color={data.me.color} photo={first} name={data.me.name} size={84} />
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#1ED760]">Yo del 2026</p>
          <h1 className="text-3xl font-black leading-tight">{data.me.name}</h1>
        </div>
      </header>

      <Block id="fotos" title="Mis fotos" help="Sube varias: en la app y en la fiesta aparece una distinta cada vez.">
        {gallery.error && !gallery.data ? (
          <ErrorBox message={gallery.error} onRetry={gallery.reload} />
        ) : !gallery.data ? (
          <Loading />
        ) : (
          <PhotoGallery photos={gallery.data.photos} max={gallery.data.max} onAdd={addPhoto} onRemove={removePhoto} />
        )}
      </Block>

      {QUESTION_SECTIONS.map((s) => {
        const list = bySection(s);
        if (!list.length && s !== 'year') return null;
        return (
          <Block key={s} title={QUESTION_SECTION_INFO[s].label} help={QUESTION_SECTION_INFO[s].help}>
            {s === 'year' && (
              <div id="musica" className="scroll-mt-4 space-y-3 rounded-[20px] bg-[#121212] p-4">
                <p className="font-extrabold">Mi año en música</p>
                <MusicForm />
              </div>
            )}
            {list.map(question)}
          </Block>
        );
      })}

      {message && <Notice tone={message.ok ? 'green' : 'red'}>{message.text}</Notice>}

      <Button variant="secondary" className="w-full" onClick={logout}>
        Cerrar sesión
      </Button>

      {changed.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-black/90 p-4 backdrop-blur">
          <div className="mx-auto max-w-md">
            <Button size="lg" className="w-full" disabled={busy} onClick={save}>
              {busy ? 'Guardando…' : `Guardar respuestas (${changed.length})`}
            </Button>
          </div>
        </div>
      )}
    </main>
  );
}
