'use client';

import Link from 'next/link';
import { MODE_INFO, type CategoryWithStatus, type HomeData } from '@fw/shared';
import { Countdown } from '@/components/Countdown';
import { Badge, cn, ErrorBox, Loading, SectionTitle } from '@/components/ui';
import { useApi } from '@/lib/client';
import { formatDate } from '@/lib/format';

function isDone(c: CategoryWithStatus) {
  if (c.phase === 'nominating') return c.myNominations > 0;
  if (c.phase === 'voting') {
    if (c.mode === 'swipe' || c.mode === 'rating') return c.eligibleCount > 0 && c.myVotes >= c.eligibleCount;
    return c.myVotes > 0;
  }
  return false;
}

function Tile({ c }: { c: CategoryWithStatus }) {
  const done = isDone(c);
  const mode = MODE_INFO[c.mode];
  return (
    <Link
      href={`/c/${c.id}`}
      className={cn(
        'relative flex aspect-square flex-col justify-between overflow-hidden rounded-2xl p-3 transition active:scale-95',
        done ? 'bg-white/[0.04]' : 'bg-gradient-to-br from-white/[0.12] to-white/[0.04]',
      )}
    >
      <span className="text-4xl">{c.emoji}</span>
      <span>
        <span className="line-clamp-3 text-sm font-extrabold leading-tight">{c.title}</span>
        <span className="mt-1 flex flex-wrap gap-1">
          {c.phase === 'voting' && (
            <Badge>
              {mode.emoji} {mode.label}
            </Badge>
          )}
          {done && <Badge tone="green">✓ Listo</Badge>}
        </span>
      </span>
    </Link>
  );
}

export default function HomePage() {
  const { data, error, reload } = useApi<HomeData>('/api/home', { refresh: 15000 });
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  const by = (phase: CategoryWithStatus['phase']) => data.categories.filter((c) => c.phase === phase);
  const nominating = by('nominating');
  const voting = by('voting');
  const closed = by('closed');
  const revealed = by('revealed');
  const pending = [...nominating, ...voting].filter((c) => !isDone(c)).length + (data.musicDone ? 0 : 1);

  return (
    <main>
      {/* Cuadro grande: modo fiesta */}
      {data.party.unlocked ? (
        <Link href="/jugar" className="bg-party anim-glow block rounded-3xl p-6 text-black">
          <p className="text-sm font-bold uppercase tracking-widest">¡Está abierto!</p>
          <p className="mt-1 text-4xl font-black">🎉 Modo Fiesta</p>
          <p className="mt-2 font-semibold">Toca para jugar →</p>
        </Link>
      ) : (
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-neutral-800 to-neutral-900 p-6">
          <span className="absolute -right-4 -top-4 text-8xl opacity-10">🔒</span>
          <p className="text-sm font-bold uppercase tracking-widest text-white/50">Bloqueado</p>
          <p className="mt-1 text-3xl font-black">🎉 Modo Fiesta</p>
          <p className="mt-2 text-sm capitalize text-white/60">{formatDate(data.party.partyAt)}</p>
          <Countdown to={data.party.partyAt} className="mt-3 block text-2xl font-black text-[#1ed760]" />
        </div>
      )}

      {pending > 0 && !data.party.unlocked && (
        <p className="mt-4 rounded-xl bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
          Tienes {pending} {pending === 1 ? 'cosa pendiente' : 'cosas pendientes'} antes de la fiesta 👇
        </p>
      )}

      <SectionTitle>🎧 Mi música</SectionTitle>
      <Link
        href="/musica"
        className="flex items-center justify-between rounded-2xl bg-gradient-to-r from-[#1db954]/30 to-transparent p-4"
      >
        <span>
          <span className="block font-extrabold">Mi año en música</span>
          <span className="text-sm text-white/60">Tu top de artistas y canciones del año</span>
        </span>
        {data.musicDone ? <Badge tone="green">✓ Listo</Badge> : <Badge tone="amber">Pendiente</Badge>}
      </Link>

      {nominating.length > 0 && (
        <>
          <SectionTitle>✍️ Para nominar</SectionTitle>
          <div className="grid grid-cols-2 gap-3">
            {nominating.map((c) => (
              <Tile key={c.id} c={c} />
            ))}
          </div>
        </>
      )}

      {voting.length > 0 && (
        <>
          <SectionTitle>🗳️ Para votar</SectionTitle>
          <div className="grid grid-cols-2 gap-3">
            {voting.map((c) => (
              <Tile key={c.id} c={c} />
            ))}
          </div>
        </>
      )}

      {revealed.length > 0 && (
        <>
          <SectionTitle>🏆 Resultados</SectionTitle>
          <div className="grid grid-cols-2 gap-3">
            {revealed.map((c) => (
              <Tile key={c.id} c={c} />
            ))}
          </div>
        </>
      )}

      {closed.length > 0 && (
        <>
          <SectionTitle>🔒 Cerradas: resultados en la fiesta</SectionTitle>
          <ul className="space-y-2">
            {closed.map((c) => (
              <li key={c.id}>
                <Link href={`/c/${c.id}`} className="flex items-center gap-3 rounded-xl bg-white/[0.04] px-4 py-3 text-sm">
                  <span className="text-xl">{c.emoji}</span>
                  <span className="flex-1 font-semibold text-white/70">{c.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      {data.categories.length === 0 && (
        <p className="mt-10 text-center text-white/50">El admin todavía no abre ninguna categoría. ¡Vuelve pronto!</p>
      )}
    </main>
  );
}
