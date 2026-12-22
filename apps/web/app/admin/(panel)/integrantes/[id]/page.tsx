'use client';

import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { type AdminMemberDetail, type MemberPhotoItem } from '@fw/shared';
import { Avatar } from '@/components/Avatar';
import { ImageUpload } from '@/components/ImageUpload';
import { PhotoGallery } from '@/components/PhotoGallery';
import { AboutForm } from '@/components/AboutForm';
import { BackLink, Badge, Button, Card, ErrorBox, Field, Input, Loading, Notice, Select, Textarea } from '@/components/ui';
import { api, useApi } from '@/lib/client';

type Draft = Record<number, { num: string; text: string }>;
type Music = { minutes: string; topArtists: string[]; topSongs: string[]; topGenre: string; note: string };

const five = (a: string[] = []) => Array.from({ length: 5 }, (_, i) => a[i] ?? '');
const toMusic = (m: AdminMemberDetail['music']): Music => ({
  minutes: m?.minutes != null ? String(m.minutes) : '',
  topArtists: five(m?.topArtists),
  topSongs: five(m?.topSongs),
  topGenre: m?.topGenre ?? '',
  note: m?.note ?? '',
});

export default function AdminMemberPage() {
  const { id } = useParams<{ id: string }>();
  const url = `/api/admin/members/${id}/detail`;
  const { data, error, reload, setData } = useApi<AdminMemberDetail>(url, { loginPath: '/admin/login' });

  const [basic, setBasic] = useState({ name: '', emoji: '', color: '#1ED760', sortOrder: 0 });
  const [draft, setDraft] = useState<Draft>({});
  const [saved, setSaved] = useState<Draft>({});
  const [music, setMusic] = useState<Music>(toMusic(null));
  const [savedMusic, setSavedMusic] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    if (!data) return;
    const m = data.member;
    setBasic({ name: m.name, emoji: m.emoji, color: m.color, sortOrder: m.sortOrder });
    const d: Draft = {};
    for (const q of data.questions) d[q.id] = { num: q.answer?.valueNum != null ? String(q.answer.valueNum) : '', text: q.answer?.valueText ?? '' };
    setDraft(d);
    setSaved(d);
    const mu = toMusic(data.music);
    setMusic(mu);
    setSavedMusic(JSON.stringify(mu));
    // Solo al cargar o recargar, no mientras se edita.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.member.id, data?.questions, data?.music]);

  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const m = data.member;

  const basicDirty = basic.name !== m.name || basic.emoji !== m.emoji || basic.color !== m.color || basic.sortOrder !== m.sortOrder;
  const changed = data.questions.filter((q) => draft[q.id]?.num !== saved[q.id]?.num || draft[q.id]?.text !== saved[q.id]?.text);
  const musicDirty = JSON.stringify(music) !== savedMusic;

  const setAnswer = (qid: number, patch: Partial<{ num: string; text: string }>) => {
    setMsg(null);
    setDraft((d) => ({ ...d, [qid]: { ...(d[qid] ?? { num: '', text: '' }), ...patch } }));
  };

  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      setMsg({ text: ok, ok: true });
      await reload();
    } catch (e) {
      setMsg({ text: (e as Error).message, ok: false });
    } finally {
      setBusy(false);
    }
  }

  const saveBasic = () => run(() => api(`/api/admin/members/${m.id}`, { method: 'PATCH', body: basic }), 'Datos guardados');

  const saveData = () =>
    run(
      () =>
        api(url, {
          method: 'PUT',
          body: {
            answers: changed.length
              ? changed.map((q) => {
                  const d = draft[q.id]!;
                  const n = d.num.replace(/[^\d.,]/g, '').replace(',', '.');
                  return {
                    questionId: q.id,
                    valueNum: q.kind === 'number' && n !== '' ? Number(n) : null,
                    valueText: q.kind === 'number' ? '' : d.text.trim(),
                  };
                })
              : undefined,
            music: musicDirty
              ? {
                  minutes: music.minutes.trim() === '' ? null : Math.max(0, Math.round(Number(music.minutes.replace(/\D/g, '')) || 0)),
                  topArtists: music.topArtists.map((s) => s.trim()),
                  topSongs: music.topSongs.map((s) => s.trim()),
                  topGenre: music.topGenre.trim(),
                  note: music.note.trim(),
                }
              : undefined,
          },
        }),
      'Respuestas guardadas',
    );

  const setPhotos = (photos: MemberPhotoItem[]) => setData((d) => (d ? { ...d, photos, member: { ...d.member, photoCount: photos.length } } : d));
  const addPhoto = async (u: string) => setPhotos((await api<{ photos: MemberPhotoItem[] }>(`/api/admin/members/${m.id}/photos`, { body: { url: u } })).photos);
  const removePhoto = async (pid: number) =>
    setPhotos((await api<{ photos: MemberPhotoItem[] }>(`/api/admin/members/${m.id}/photos?id=${pid}`, { method: 'DELETE' })).photos);

  return (
    <main className="space-y-6 pb-24">
      <BackLink href="/admin/integrantes" label="Integrantes" />
      <div className="flex items-center gap-4">
        <Avatar emoji={m.emoji} color={m.color} photo={data.photos[0]?.url ?? m.photoUrl} size={72} />
        <div>
          <h1 className="text-3xl font-black">{m.name}</h1>
          <p className="text-sm text-white/60">{m.hasPin ? 'Ya entró a la app' : 'Todavía no entra a la app'}</p>
        </div>
      </div>

      <Card className="space-y-4">
        <h2 className="text-xl font-black">Datos básicos</h2>
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Emoji">
            <Input value={basic.emoji} onChange={(e) => setBasic({ ...basic, emoji: e.target.value })} className="w-16 px-2 text-center" maxLength={16} />
          </Field>
          <div className="min-w-40 flex-1">
            <Field label="Nombre">
              <Input value={basic.name} onChange={(e) => setBasic({ ...basic, name: e.target.value })} maxLength={40} />
            </Field>
          </div>
          <Field label="Color">
            <input type="color" value={basic.color} onChange={(e) => setBasic({ ...basic, color: e.target.value })} className="h-12 w-12 rounded-lg bg-transparent" />
          </Field>
          <Field label="Orden">
            <Input type="number" value={basic.sortOrder} onChange={(e) => setBasic({ ...basic, sortOrder: Number(e.target.value) || 0 })} className="w-20" />
          </Field>
          <Button disabled={!basicDirty || busy} onClick={saveBasic}>
            Guardar
          </Button>
        </div>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-xl font-black">Fotos</h2>
        <p className="text-sm text-white/60">En la app, las categorías, las nominaciones y la fiesta se muestra una de estas al azar.</p>
        <PhotoGallery photos={data.photos} max={data.maxPhotos} onAdd={addPhoto} onRemove={removePhoto} />
      </Card>

      <Card className="space-y-3">
        <h2 className="text-xl font-black">Pistas sobre sí (Adivina quién es)</h2>
        <p className="text-sm text-white/60">Con 6 o más, puede salir en el juego.</p>
        <AboutForm
          items={data.about}
          onSave={async (answers) => {
            await api(url, { method: 'PUT', body: { about: answers } });
          }}
        />
      </Card>

      <Card className="space-y-4">
        <h2 className="text-xl font-black">Mi año en datos</h2>
        <p className="text-sm text-white/60">Puedes corregir cualquier respuesta, aunque la pregunta ya esté cerrada.</p>
        {data.questions.length === 0 && <p className="text-sm text-white/50">Todavía no hay preguntas.</p>}
        {data.questions.map((q) => {
          const d = draft[q.id] ?? { num: '', text: '' };
          return (
            <div key={q.id} className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-white/85">{q.prompt}</span>
                {q.phase === 'revealed' && <Badge tone="blue">Revelada</Badge>}
              </div>
              {q.kind === 'number' && (
                <div className="flex items-center gap-2">
                  <Input inputMode="decimal" value={d.num} onChange={(e) => setAnswer(q.id, { num: e.target.value })} className="max-w-48" placeholder="Sin respuesta" />
                  {q.unit && <span className="text-sm text-white/50">{q.unit}</span>}
                </div>
              )}
              {q.kind === 'text' && <Input value={d.text} onChange={(e) => setAnswer(q.id, { text: e.target.value })} maxLength={300} placeholder="Sin respuesta" />}
              {q.kind === 'choice' && (
                <Select value={d.text} onChange={(e) => setAnswer(q.id, { text: e.target.value })}>
                  <option value="">Sin respuesta</option>
                  {q.choices.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              )}
              {q.kind === 'photo' && <ImageUpload value={d.text || null} onChange={(u) => setAnswer(q.id, { text: u ?? '' })} />}
            </div>
          );
        })}
      </Card>

      <Card className="space-y-4">
        <h2 className="text-xl font-black">Música</h2>
        <Field label="Minutos escuchados en el año">
          <Input inputMode="numeric" value={music.minutes} onChange={(e) => setMusic({ ...music, minutes: e.target.value })} className="max-w-48" />
        </Field>
        <div className="grid gap-4 md:grid-cols-2">
          {(['topArtists', 'topSongs'] as const).map((k) => (
            <Field key={k} label={k === 'topArtists' ? 'Top 5 artistas' : 'Top 5 canciones'}>
              <div className="space-y-1.5">
                {music[k].map((v, i) => (
                  <Input
                    key={i}
                    value={v}
                    placeholder={`#${i + 1}`}
                    maxLength={k === 'topArtists' ? 80 : 120}
                    onChange={(e) => setMusic({ ...music, [k]: music[k].map((x, j) => (j === i ? e.target.value : x)) })}
                  />
                ))}
              </div>
            </Field>
          ))}
        </div>
        <Field label="Género favorito">
          <Input value={music.topGenre} onChange={(e) => setMusic({ ...music, topGenre: e.target.value })} maxLength={60} />
        </Field>
        <Field label="Comentario">
          <Textarea value={music.note} onChange={(e) => setMusic({ ...music, note: e.target.value })} maxLength={280} />
        </Field>
      </Card>

      {msg && <Notice tone={msg.ok ? 'green' : 'red'}>{msg.text}</Notice>}

      {(changed.length > 0 || musicDirty) && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-black/90 p-4 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
            <span className="text-sm text-white/70">
              Cambios sin guardar{changed.length ? ` · ${changed.length} respuesta${changed.length === 1 ? '' : 's'}` : ''}
              {musicDirty ? ' · música' : ''}
            </span>
            <Button disabled={busy} onClick={saveData}>
              {busy ? 'Guardando…' : 'Guardar cambios'}
            </Button>
          </div>
        </div>
      )}
    </main>
  );
}
