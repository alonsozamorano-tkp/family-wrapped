'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { MODE_INFO, type CategoryWithStatus, type HomeData } from '@fw/shared';
import { Countdown } from '@/components/Countdown';
import { Badge, cn, ErrorBox, Loading, SectionTitle } from '@/components/ui';
import { useApi } from '@/lib/client';
import { formatDate } from '@/lib/format';

function isDone(c: CategoryWithStatus) {
  if (c.phase === 'nominating') return c.myNominations > 0 || !c.membersCanNominate;
  if (c.phase === 'voting') {
    if (c.mode === 'swipe' || c.mode === 'rating') return c.eligibleCount > 0 && c.myVotes >= c.eligibleCount;
    return c.myVotes > 0;
  }
  return false;
}

function Tile({ c, betsLocked }: { c: CategoryWithStatus; betsLocked: boolean }) {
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
      <span className="flex items-start justify-between">
        <span className="text-4xl">{c.emoji}</span>
        {c.phase !== 'revealed' && !betsLocked && <span className={cn('text-lg', c.myBet ? '' : 'opacity-30 grayscale')}>🎰</span>}
      </span>
      <span>
        <span className="line-clamp-3 text-sm font-extrabold leading-tight">{c.title}</span>
        <span className="mt-1 flex flex-wrap gap-1">
          {c.phase === 'nominating' && <Badge tone="blue">✍️ Nominar</Badge>}
          {c.phase === 'voting' && (
            <Badge>
              {mode.emoji} {mode.label}
            </Badge>
          )}
          {done && <Badge tone="green">✓</Badge>}
        </span>
      </span>
    </Link>
  );
}

function SectionCard({
  href,
  emoji,
  title,
  subtitle,
  progress,
  gradient,
}: {
  href: string;
  emoji: string;
  title: string;
  subtitle: string;
  progress: { done: number; total: number } | null;
  gradient: string;
}) {
  const complete = progress && progress.total > 0 && progress.done >= progress.total;
  return (
    <Link href={href} className={cn('flex items-center gap-4 rounded-2xl bg-gradient-to-r p-4 transition active:scale-[0.98]', gradient)}>
      <span className="text-4xl">{emoji}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-extrabold leading-tight">{title}</span>
        <span className="block text-sm text-white/60">{subtitle}</span>
      </span>
      {progress && progress.total > 0 && (
        <Badge tone={complete ? 'green' : 'amber'}>
          {complete ? '✓ Listo' : `${progress.done}/${progress.total}`}
        </Badge>
      )}
    </Link>
  );
}

function Group({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <>
      <SectionTitle>{title}</SectionTitle>
      {children}
    </>
  );
}

export default function HomePage() {
  const router = useRouter();
  const { data, error, reload } = useApi<HomeData>('/api/home', { refresh: 15000 });
  const unlocked = data?.party.unlocked;

  // Si empezó la fiesta, entramos solos a la sala (salvo que la persona haya salido a mirar el inicio).
  useEffect(() => {
    if (unlocked && sessionStorage.getItem('fw_left_party') !== '1') router.replace('/jugar');
  }, [unlocked, router]);

  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  const awards = data.categories.filter((c) => c.section === 'awards');
  const family = data.categories.filter((c) => c.section === 'family');
  const familyOpen = family.filter((c) => c.phase === 'voting');
  const familyDone = familyOpen.filter((c) => c.myVotes > 0).length;

  const by = (phase: CategoryWithStatus['phase']) => awards.filter((c) => c.phase === phase);
  const nominating = by('nominating');
  const voting = by('voting');
  const closed = by('closed');
  const revealed = data.categories.filter((c) => c.phase === 'revealed');

  const pendingAwards = [...nominating, ...voting].filter((c) => !isDone(c)).length;
  const pending =
    pendingAwards + (familyOpen.length - familyDone) + (data.data.total - data.data.done) + (data.musicDone ? 0 : 1);
  const bettable = data.categories.filter((c) => c.phase !== 'revealed' && c.optionCount > 0);
  const betsMade = bettable.filter((c) => c.myBet).length;

  return (
    <main>
      {/* Cuadro grande: modo fiesta */}
      {data.party.unlocked ? (
        <Link href="/jugar" className="bg-party anim-glow block rounded-3xl p-6 text-black">
          <p className="text-sm font-bold uppercase tracking-widest">¡Empezó!</p>
          <p className="mt-1 text-4xl font-black">🎉 Modo Fiesta</p>
          <p className="mt-2 font-semibold">Toca para entrar a la sala →</p>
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

      {!data.party.unlocked && (pending > 0 || bettable.length > 0) && (
        <div className="mt-4 space-y-1 rounded-xl bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
          {pending > 0 && <p>📝 Te quedan {pending} {pending === 1 ? 'cosa pendiente' : 'cosas pendientes'} antes de la fiesta.</p>}
          {bettable.length > 0 && (
            <p>
              🎰 Apuestas: {betsMade} de {bettable.length}. Puedes cambiarlas hasta que empiece la fiesta.
            </p>
          )}
        </div>
      )}

      <div className="mt-6 space-y-3">
        <SectionCard
          href="/mas-probable"
          emoji="🤔"
          title="¿Quién es más probable que…?"
          subtitle="Toda la familia es candidata"
          progress={familyOpen.length ? { done: familyDone, total: familyOpen.length } : null}
          gradient="from-fuchsia-500/30 to-transparent"
        />
        <SectionCard
          href="/datos"
          emoji="📋"
          title="Mi año en datos"
          subtitle="Tus números del año y tu música"
          progress={{ done: data.data.done + (data.musicDone ? 1 : 0), total: data.data.total + 1 }}
          gradient="from-sky-500/30 to-transparent"
        />
      </div>

      {nominating.length > 0 && (
        <Group title="🏆 Premios · para nominar">
          <div className="grid grid-cols-2 gap-3">
            {nominating.map((c) => (
              <Tile key={c.id} c={c} betsLocked={data.betsLocked} />
            ))}
          </div>
        </Group>
      )}

      {voting.length > 0 && (
        <Group title="🏆 Premios · para votar">
          <div className="grid grid-cols-2 gap-3">
            {voting.map((c) => (
              <Tile key={c.id} c={c} betsLocked={data.betsLocked} />
            ))}
          </div>
        </Group>
      )}

      {closed.length > 0 && (
        <Group title="🔒 Cerradas: resultados en la fiesta">
          <div className="grid grid-cols-2 gap-3">
            {closed.map((c) => (
              <Tile key={c.id} c={c} betsLocked={data.betsLocked} />
            ))}
          </div>
        </Group>
      )}

      {revealed.length > 0 && (
        <Group title="🏆 Resultados">
          <div className="grid grid-cols-2 gap-3">
            {revealed.map((c) => (
              <Tile key={c.id} c={c} betsLocked={data.betsLocked} />
            ))}
          </div>
        </Group>
      )}

      {awards.length === 0 && family.length === 0 && (
        <p className="mt-10 text-center text-white/50">El admin todavía no abre ninguna categoría. ¡Vuelve pronto!</p>
      )}
    </main>
  );
}
