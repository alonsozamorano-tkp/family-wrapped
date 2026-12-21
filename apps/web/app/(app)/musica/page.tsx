'use client';

import { useEffect, useState } from 'react';
import type { MusicEntry } from '@fw/shared';
import { BackLink, Button, ErrorBox, Field, Input, Loading, Notice, Textarea } from '@/components/ui';
import { api, useApi } from '@/lib/client';

const five = (list: string[] = []) => Array.from({ length: 5 }, (_, i) => list[i] ?? '');

export default function MusicPage() {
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
    setArtists(five(e.topArtists));
    setSongs(five(e.topSongs));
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
          topArtists: artists.map((a) => a.trim()).filter(Boolean),
          topSongs: songs.map((s) => s.trim()).filter(Boolean),
          topGenre: genre.trim(),
          note: note.trim(),
        },
      });
      setMessage({ text: '¡Guardado! 🎧 Esto aparecerá en la fiesta.', ok: true });
    } catch (e) {
      setMessage({ text: (e as Error).message, ok: false });
    } finally {
      setBusy(false);
    }
  }

  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  const listInputs = (values: string[], set: (v: string[]) => void, placeholder: string) =>
    values.map((v, i) => (
      <div key={i} className="flex items-center gap-2">
        <span className="w-5 text-right font-black text-white/40">{i + 1}</span>
        <Input
          value={v}
          maxLength={120}
          placeholder={i === 0 ? placeholder : ''}
          onChange={(e) => set(values.map((x, j) => (j === i ? e.target.value : x)))}
        />
      </div>
    ));

  return (
    <main className="space-y-6">
      <BackLink href="/datos" label="Mi año en datos" />
      <header>
        <h1 className="text-3xl font-black tracking-tight">🎧 Mi año en música</h1>
        <p className="mt-2 text-sm text-white/60">
          Abre Spotify → <b>Wrapped 2026</b> y copia tus datos. Si usas otra app (YouTube Music, Apple Music) pon tus favoritos
          igual. En la fiesta habrá un juego para adivinar de quién es cada Wrapped 👀
        </p>
      </header>

      <Field label="Minutos escuchados en el año">
        <Input inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value)} placeholder="Ej: 35000" />
      </Field>

      <div className="space-y-2">
        <p className="text-sm font-semibold text-white/80">Top 5 artistas</p>
        {listInputs(artists, setArtists, 'Tu artista #1')}
      </div>

      <div className="space-y-2">
        <p className="text-sm font-semibold text-white/80">Top 5 canciones</p>
        {listInputs(songs, setSongs, 'Canción – Artista')}
      </div>

      <Field label="Género principal">
        <Input value={genre} maxLength={60} onChange={(e) => setGenre(e.target.value)} placeholder="Ej: Reggaetón" />
      </Field>

      <Field label="Dato curioso de tu año musical (opcional)">
        <Textarea value={note} maxLength={280} onChange={(e) => setNote(e.target.value)} placeholder="Ej: escuché la misma canción 300 veces en marzo" />
      </Field>

      {message && <Notice tone={message.ok ? 'green' : 'red'}>{message.text}</Notice>}
      <Button size="lg" className="w-full" disabled={busy} onClick={save}>
        {busy ? 'Guardando…' : 'Guardar'}
      </Button>
    </main>
  );
}
