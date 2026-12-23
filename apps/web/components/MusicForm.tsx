'use client';

import { useEffect, useState } from 'react';
import type { MediaItem, MediaKind, MusicEntry } from '@fw/shared';
import { MediaCredit, MediaSearch, MediaThumb, PreviewButton } from '@/components/MediaSearch';
import { Button, ErrorBox, Field, Input, Loading, Notice, Textarea } from '@/components/ui';
import { api, useApi } from '@/lib/client';

type Slot = { text: string; media: MediaItem | null };
const five = (list: string[] = [], media: (MediaItem | null)[] = []): Slot[] =>
  Array.from({ length: 5 }, (_, i) => ({ text: list[i] ?? '', media: media[i] ?? null }));

/** Un puesto del top 5: se busca en Deezer (o se escribe a mano si no aparece). */
function SlotInput({ n, kind, slot, onChange }: { n: number; kind: MediaKind; slot: Slot; onChange: (s: Slot) => void }) {
  const [editing, setEditing] = useState(false);
  const empty = !slot.text && !slot.media;
  return (
    <div className="flex items-start gap-2">
      <span className="mt-3 w-5 text-right font-black text-white/40">{n}</span>
      <div className="min-w-0 flex-1">
        {!empty && !editing ? (
          <div className="flex items-center gap-3 rounded-[14px] bg-white/5 p-2">
            {slot.media ? <MediaThumb item={slot.media} size={44} /> : <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-white/10">🎵</span>}
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold">{slot.media?.title ?? slot.text}</span>
              {slot.media?.subtitle && kind === 'track' && <span className="block truncate text-sm text-white/55">{slot.media.subtitle}</span>}
              {!slot.media && <span className="block text-xs text-white/40">Escrito a mano · toca Cambiar para buscarlo</span>}
            </span>
            {slot.media?.preview && <PreviewButton url={slot.media.preview} />}
            <button type="button" className="px-1 text-xs font-bold text-white/55 underline" onClick={() => setEditing(true)}>
              Cambiar
            </button>
            <button type="button" aria-label="Quitar" className="px-1 text-lg text-white/40" onClick={() => onChange({ text: '', media: null })}>
              ×
            </button>
          </div>
        ) : (
          <MediaSearch
            kind={kind}
            compact
            initialQuery={editing ? slot.text : ''}
            placeholder={n === 1 ? (kind === 'track' ? 'Busca tu canción #1' : 'Busca tu artista #1') : kind === 'track' ? 'Busca una canción' : 'Busca un artista'}
            onPick={(m) => {
              onChange({ text: (kind === 'track' ? `${m.title} – ${m.subtitle}` : m.title).slice(0, kind === 'track' ? 120 : 80), media: m });
              setEditing(false);
            }}
            onManual={(text) => {
              onChange({ text: text.slice(0, kind === 'track' ? 120 : 80), media: null });
              setEditing(false);
            }}
          />
        )}
      </div>
    </div>
  );
}

/** Formulario de "Mi año en música" (va dentro de "Yo"). */
export function MusicForm() {
  const { data, error, reload } = useApi<{ entry: MusicEntry | null }>('/api/music');
  const [minutes, setMinutes] = useState('');
  const [artists, setArtists] = useState(five());
  const [songs, setSongs] = useState(five());
  const [genre, setGenre] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    const e = data?.entry;
    if (!e) return;
    setMinutes(e.minutes != null ? String(e.minutes) : '');
    setArtists(five(e.topArtists, e.artistsMedia));
    setSongs(five(e.topSongs, e.songsMedia));
    setGenre(e.topGenre);
    setNote(e.note);
  }, [data]);

  async function save() {
    setBusy(true);
    setMessage(null);
    try {
      await api('/api/music', {
        method: 'PUT',
        body: {
          minutes: minutes.trim() ? Number(minutes.replace(/\D/g, '')) : null,
          topArtists: artists.map((a) => a.text.trim()),
          artistsMedia: artists.map((a) => (a.text.trim() ? a.media : null)),
          topSongs: songs.map((s) => s.text.trim()),
          songsMedia: songs.map((s) => (s.text.trim() ? s.media : null)),
          topGenre: genre.trim(),
          note: note.trim(),
        },
      });
      setMessage({ text: '¡Música guardada!', ok: true });
    } catch (e) {
      setMessage({ text: (e as Error).message, ok: false });
    } finally {
      setBusy(false);
    }
  }

  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  const listInputs = (values: Slot[], set: (v: Slot[]) => void, kind: MediaKind) =>
    values.map((v, i) => (
      <SlotInput key={i} n={i + 1} kind={kind} slot={v} onChange={(nv) => set(values.map((x, j) => (j === i ? nv : x)))} />
    ));

  return (
    <div className="space-y-5">
      <p className="text-sm text-white/60">
        Abre Spotify → <b>Wrapped 2026</b> y copia tus datos (o tus favoritos si usas otra app). En la fiesta habrá un juego para
        adivinar de quién es cada Wrapped.
      </p>

      <Field label="Minutos escuchados en el año">
        <Input inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value)} placeholder="Ej: 35000" />
      </Field>

      <div className="space-y-2">
        <p className="text-sm font-semibold text-white/80">Top 5 artistas</p>
        {listInputs(artists, setArtists, 'artist')}
      </div>

      <div className="space-y-2">
        <p className="text-sm font-semibold text-white/80">Top 5 canciones</p>
        {listInputs(songs, setSongs, 'track')}
        <MediaCredit kind="track" />
      </div>

      <Field label="Género principal">
        <Input value={genre} maxLength={60} onChange={(e) => setGenre(e.target.value)} placeholder="Ej: Reggaetón" />
      </Field>

      <Field label="Dato curioso de tu año musical (opcional)">
        <Textarea value={note} maxLength={280} onChange={(e) => setNote(e.target.value)} placeholder="Ej: escuché la misma canción 300 veces en marzo" />
      </Field>

      {message && <Notice tone={message.ok ? 'green' : 'red'}>{message.text}</Notice>}
      <Button size="lg" className="w-full" disabled={busy} onClick={save}>
        {busy ? 'Guardando…' : 'Guardar música'}
      </Button>
    </div>
  );
}
