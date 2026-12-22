'use client';

import type { MusicEntryWithMember } from '@fw/shared';
import { Avatar } from '@/components/Avatar';
import { Card, ErrorBox, Loading } from '@/components/ui';
import { useApi } from '@/lib/client';
import { formatNumber, timeAgo } from '@/lib/format';

export default function AdminMusic() {
  const { data, error, reload } = useApi<MusicEntryWithMember[]>('/api/admin/music', { loginPath: '/admin/login' });
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  return (
    <main className="space-y-6">
      <h1 className="text-3xl font-black">Música ({data.length})</h1>
      <p className="text-sm text-white/60">Lo que cada uno cargó en “Mi música”. Lo usas en la fiesta para las rondas de adivinar.</p>
      <div className="grid gap-3 md:grid-cols-2">
        {data.map((e) => (
          <Card key={e.memberId} className="space-y-2">
            <div className="flex items-center gap-3">
              <Avatar emoji={e.emoji} color={e.color} photo={e.photoUrl} size={40} />
              <div className="flex-1">
                <p className="font-bold">{e.name}</p>
                <p className="text-xs text-white/50">Actualizado {timeAgo(e.updatedAt)}</p>
              </div>
              <p className="text-right font-black text-[#1ED760]">{e.minutes != null ? `${formatNumber(e.minutes)} min` : '—'}</p>
            </div>
            <p className="text-sm">
              <span className="text-white/50">Artistas:</span> {e.topArtists.join(', ') || '—'}
            </p>
            <p className="text-sm">
              <span className="text-white/50">Canciones:</span> {e.topSongs.join(', ') || '—'}
            </p>
            <p className="text-sm">
              <span className="text-white/50">Género:</span> {e.topGenre || '—'}
            </p>
            {e.note && <p className="text-sm italic text-white/60">“{e.note}”</p>}
          </Card>
        ))}
      </div>
    </main>
  );
}
