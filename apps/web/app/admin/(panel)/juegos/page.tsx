'use client';

import Link from 'next/link';
import { useState } from 'react';
import { POINTS, type GameInfo } from '@fw/shared';
import { Avatar } from '@/components/Avatar';
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, SectionTitle } from '@/components/ui';
import { api, useApi } from '@/lib/client';

interface Data {
  games: GameInfo[];
  players: { id: number; name: string; emoji: string; color: string; photoUrl: string | null; clues: number }[];
}

interface TrophyItem {
  key: string;
  icon: string;
  title: string;
  description: string;
  original: { icon: string; title: string; description: string };
  winners: string[];
}

function TrophyRow({ t, onChange }: { t: TrophyItem; onChange: () => void }) {
  const [icon, setIcon] = useState(t.icon);
  const [title, setTitle] = useState(t.title);
  const [description, setDescription] = useState(t.description);
  const dirty = icon !== t.icon || title !== t.title || description !== t.description;
  const changed = t.icon !== t.original.icon || t.title !== t.original.title || t.description !== t.original.description;
  async function save(reset = false) {
    try {
      await api('/api/admin/achievements', { method: 'PUT', body: reset ? { key: t.key, reset: true } : { key: t.key, icon, title, description } });
      onChange();
    } catch (e) {
      alert((e as Error).message);
    }
  }
  return (
    <Card className="grid gap-2 md:grid-cols-[70px_1fr_1.6fr_auto] md:items-end">
      <Field label="Ícono">
        <Input value={icon} onChange={(e) => setIcon(e.target.value)} maxLength={8} className="text-center text-xl" />
      </Field>
      <Field label="Nombre">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} />
      </Field>
      <Field label="Cómo se gana (se muestra en la tele)" hint={t.winners.length ? `Ganado por: ${t.winners.join(', ')}` : 'Nadie lo ha ganado aún'}>
        <Input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={160} />
      </Field>
      <div className="flex gap-2">
        <Button size="sm" disabled={!dirty || !title.trim()} onClick={() => save()}>
          Guardar
        </Button>
        {changed && (
          <Button size="sm" variant="ghost" onClick={() => save(true)} title={`Original: ${t.original.title}`}>
            Restaurar
          </Button>
        )}
      </div>
    </Card>
  );
}

export default function AdminGames() {
  const trophies = useApi<{ items: TrophyItem[] }>('/api/admin/achievements', { loginPath: '/admin/login' });
  const { data, error, reload } = useApi<Data>('/api/admin/games', { loginPath: '/admin/login', refresh: 10000 });
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  return (
    <main className="space-y-6">
      <h1 className="text-3xl font-black">Juegos</h1>
      <p className="text-sm text-white/60">
        Se lanzan desde <b>Control fiesta</b> cuando se cumplen sus condiciones. Las pistas de “Adivina quién es” salen de las
        preguntas de <Link href="/admin/yo" className="font-bold text-[#1ED760]">Yo</Link> y <Link href="/admin/numeros" className="font-bold text-[#1ED760]">Mis números</Link> que tienen “pista”.
      </p>

      <div className="grid gap-3 md:grid-cols-2">
        {data.games.map((g) => (
          <Card key={g.kind} className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-black">{g.name}</h2>
              <Badge tone={g.available ? 'green' : 'amber'}>{g.available ? 'Disponible' : 'Aún no'}</Badge>
            </div>
            <p className="text-sm text-white/70">{g.description}</p>
            <p className="text-xs text-white/50">{g.reason}</p>
          </Card>
        ))}
      </div>

      <SectionTitle>Trofeos ({trophies.data?.items.length ?? 0})</SectionTitle>
      <p className="text-sm text-white/60">
        Se ganan en vivo durante la fiesta (solo el primero) y suman {POINTS.trophy} puntos cada uno. La condición para ganarlos no cambia: aquí
        solo cambias cómo se llaman y cómo se muestran.
      </p>
      <div className="space-y-2">
        {trophies.data?.items.map((t) => (
          <TrophyRow key={`${t.key}-${t.title}-${t.icon}-${t.description}`} t={t} onChange={trophies.reload} />
        ))}
      </div>

      <SectionTitle>Datos con pista por persona (se necesitan 6)</SectionTitle>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {data.players.map((m) => (
          <Link key={m.id} href={`/admin/integrantes/${m.id}`} className="flex items-center gap-2 rounded-[14px] bg-[#121212] p-2">
            <Avatar emoji={m.emoji} color={m.color} photo={m.photoUrl} size={32} />
            <span className="min-w-0 flex-1 truncate text-sm font-bold">{m.name}</span>
            <Badge tone={m.clues >= 6 ? 'green' : 'default'}>{m.clues}</Badge>
          </Link>
        ))}
      </div>
    </main>
  );
}
