'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { canNominate, MODE_INFO, type CategoryWithStatus, type HomeData } from '@fw/shared';
import { CategoryCard, TitleLabel } from '@/components/CategoryCard';
import { Countdown } from '@/components/Countdown';
import { Badge, cn, ErrorBox, Loading, SectionTitle } from '@/components/ui';
import { useApi } from '@/lib/client';
import { formatDate } from '@/lib/format';

/** Listo = ya votó (y, si es de cosas, también nominó). */
function isDone(c: CategoryWithStatus) {
  if (c.phase === 'revealed') return false;
  if (canNominate(c) && c.myNominations === 0) return false;
  if (c.mode === 'swipe' || c.mode === 'rating') return c.eligibleCount > 0 && c.myVotes >= c.eligibleCount;
  return c.myVotes > 0;
}

function Tile({ c, betsLocked }: { c: CategoryWithStatus; betsLocked: boolean }) {
  const open = !betsLocked && c.phase !== 'revealed';
  const done = open && isDone(c);
  const mode = MODE_INFO[c.mode];
  return (
    <CategoryCard
      href={`/c/${c.id}`}
      title={c.title}
      coverUrl={c.coverUrl}
      gradientIndex={c.id}
      dimmed={done}
      topLeft={
        <>
          {open && canNominate(c) && c.myNominations === 0 && <Badge tone="amber">Nomina y vota</Badge>}
          {open && !done && !(canNominate(c) && c.myNominations === 0) && <Badge tone="amber">{mode.label}</Badge>}
          {!open && c.phase !== 'revealed' && <Badge>Cerrada</Badge>}
          {done && <Badge tone="green">Listo</Badge>}
          {open && c.myBet && <Badge tone="red">Apostaste</Badge>}
        </>
      }
    />
  );
}

function SectionCard({
  href,
  title,
  subtitle,
  progress,
  gradient,
}: {
  href: string;
  title: string;
  subtitle: string;
  progress: { done: number; total: number } | null;
  gradient: string;
}) {
  const complete = progress && progress.total > 0 && progress.done >= progress.total;
  return (
    <Link href={href} className={cn('fw-bgmove relative flex min-h-24 items-end rounded-[20px] p-4 pl-0 transition active:scale-[0.98]', gradient)}>
      <span className="-ml-2.5 min-w-0 flex-1">
        <TitleLabel size="lg">{title}</TitleLabel>
        <span className="mt-2 block pl-2.5 text-sm font-semibold text-white/85">{subtitle}</span>
      </span>
      {progress && progress.total > 0 && (
        <span className="absolute right-3 top-3">
          <Badge tone={complete ? 'green' : 'amber'}>{complete ? 'Listo' : `${progress.done}/${progress.total}`}</Badge>
        </span>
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
  const preParty = !data.party.unlocked;
  const familyOpen = preParty ? family.filter((c) => c.phase !== 'revealed') : [];
  const familyDone = familyOpen.filter((c) => c.myVotes > 0).length;

  // Pre-fiesta: todo abierto. Post-fiesta: cerradas hasta que se revelan en la tele.
  const active = awards.filter((c) => c.phase !== 'revealed');
  const open = preParty ? active : [];
  const closed = preParty ? [] : active;
  const revealed = data.categories.filter((c) => c.phase === 'revealed');

  const pendingAwards = open.filter((c) => !isDone(c)).length;
  const pending =
    pendingAwards +
    (familyOpen.length - familyDone) +
    (data.data.total - data.data.done) +
    (data.musicDone ? 0 : 1) +
    (preParty && data.about.done < Math.min(6, data.about.total) ? 1 : 0);
  const bettable = data.categories.filter((c) => c.phase !== 'revealed' && c.optionCount > 0);
  const betsMade = bettable.filter((c) => c.myBet).length;

  return (
    <main>
      {/* Cuadro grande: modo fiesta */}
      <Link
        href={data.party.unlocked ? '/jugar' : '#'}
        aria-disabled={!data.party.unlocked}
        onClick={(e) => {
          if (!data.party.unlocked) e.preventDefault();
        }}
        className={cn('fw-anim-border block rounded-[28px] p-[3px]', !data.party.unlocked && 'cursor-default')}
      >
        <span className="flex flex-col gap-1.5 rounded-[25px] bg-black px-6 py-6">
          <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#B3B3B3]">
            {data.party.unlocked ? '¡Empezó!' : 'Bloqueado'}
          </span>
          <span className="text-4xl font-black leading-none tracking-tight">Modo Fiesta</span>
          {data.party.unlocked ? (
            <span className="mt-1 font-bold text-[#1ED760]">Toca para entrar a la sala →</span>
          ) : (
            <>
              <span className="text-sm capitalize text-[#B3B3B3]">{formatDate(data.party.partyAt)}</span>
              <Countdown to={data.party.partyAt} className="mt-2 block text-3xl font-black tabular-nums text-[#1ED760]" />
            </>
          )}
        </span>
      </Link>

      {!data.party.unlocked && (pending > 0 || bettable.length > 0) && (
        <div className="mt-4 space-y-1 rounded-[14px] border-2 border-[#CDF564]/40 px-4 py-3 text-sm text-[#CDF564]">
          {pending > 0 && <p>Te quedan {pending} {pending === 1 ? 'cosa pendiente' : 'cosas pendientes'} antes de la fiesta.</p>}
          {bettable.length > 0 && (
            <p>
              Apuestas: {betsMade} de {bettable.length}. Puedes cambiarlas hasta que empiece la fiesta.
            </p>
          )}
        </div>
      )}

      <div className="mt-6 space-y-3">
        <SectionCard
          href="/mas-probable"
          title="¿Quién es más probable que…?"
          subtitle="Toda la familia es candidata"
          progress={familyOpen.length ? { done: familyDone, total: familyOpen.length } : null}
          gradient="fw-g0"
        />
        <SectionCard
          href="/datos"
          title="Mi año en datos"
          subtitle="Tus números del año y tu música"
          progress={{ done: data.data.done + (data.musicDone ? 1 : 0), total: data.data.total + 1 }}
          gradient="fw-g2"
        />
        {preParty && data.about.total > 0 && (
          <SectionCard
            href="/perfil#pistas"
            title="Pistas sobre ti"
            subtitle="Para el juego “Adivina quién es”"
            progress={{ done: data.about.done, total: data.about.total }}
            gradient="fw-g3"
          />
        )}
      </div>

      {open.length > 0 && (
        <Group title="Premios">
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 pl-1">
            {open.map((c) => (
              <Tile key={c.id} c={c} betsLocked={data.betsLocked} />
            ))}
          </div>
        </Group>
      )}

      {closed.length > 0 && (
        <Group title="Cerradas: resultados en la fiesta">
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 pl-1">
            {closed.map((c) => (
              <Tile key={c.id} c={c} betsLocked={data.betsLocked} />
            ))}
          </div>
        </Group>
      )}

      {revealed.length > 0 && (
        <Group title="Resultados">
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 pl-1">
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
