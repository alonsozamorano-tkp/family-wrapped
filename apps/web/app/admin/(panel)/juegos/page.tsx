'use client';

import Link from 'next/link';
import type { GameInfo } from '@fw/shared';
import { Avatar } from '@/components/Avatar';
import { Badge, Card, ErrorBox, Loading, SectionTitle } from '@/components/ui';
import { useApi } from '@/lib/client';

interface Data {
  games: GameInfo[];
  players: { id: number; name: string; emoji: string; color: string; photoUrl: string | null; clues: number }[];
}

export default function AdminGames() {
  const { data, error, reload } = useApi<Data>('/api/admin/games', { loginPath: '/admin/login', refresh: 10000 });
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  return (
    <main className="space-y-6">
      <h1 className="text-3xl font-black">Juegos</h1>
      <p className="text-sm text-white/60">
        Se lanzan desde <b>Control fiesta</b> cuando se cumplen sus condiciones. Las pistas de “Adivina quién es” salen de las
        preguntas de <Link href="/admin/datos" className="font-bold text-[#1ED760]">Yo del 2026</Link> que tienen “pista”.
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
