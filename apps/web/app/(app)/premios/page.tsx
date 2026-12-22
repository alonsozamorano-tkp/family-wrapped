'use client';

import type { ReactNode } from 'react';
import { canNominate, MODE_INFO, type CategoryWithStatus } from '@fw/shared';
import { CategoryCard } from '@/components/CategoryCard';
import { BetTag } from '@/components/BetStrip';
import { SectionCard } from '@/components/SectionCard';
import { BackLink, Badge, ErrorBox, Loading, SectionTitle } from '@/components/ui';
import { useApi } from '@/lib/client';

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
          {c.phase !== 'revealed' && c.myBet && <BetTag />}
        </>
      }
    />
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

interface PremiosData {
  categories: CategoryWithStatus[];
  betsLocked: boolean;
  partyUnlocked: boolean;
}

export default function PremiosPage() {
  const { data, error, reload } = useApi<PremiosData>('/api/premios', { refresh: 20000 });
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  const awards = data.categories.filter((c) => c.section === 'awards');
  const family = data.categories.filter((c) => c.section === 'family');
  const preParty = !data.partyUnlocked;
  const familyOpen = preParty ? family.filter((c) => c.phase !== 'revealed') : [];
  const familyDone = familyOpen.filter((c) => c.myVotes > 0).length;

  // Pre-fiesta: todo abierto. Post-fiesta: cerradas hasta que se revelan en la tele.
  const active = awards.filter((c) => c.phase !== 'revealed');
  // Primero lo que falta por hacer, al final lo ya hecho (sin cambiar el orden dentro de cada grupo).
  const open = preParty ? [...active.filter((c) => !isDone(c)), ...active.filter((c) => isDone(c))] : [];
  const closed = preParty ? [] : active;
  const revealed = data.categories.filter((c) => c.phase === 'revealed');
  const bettable = data.categories.filter((c) => c.phase !== 'revealed' && c.optionCount > 0);
  const betsMade = bettable.filter((c) => c.myBet).length;

  return (
    <main>
      <BackLink href="/inicio" />
      <h1 className="mb-1 mt-4 text-3xl font-black tracking-tight">Premios</h1>
      <p className="text-sm text-white/60">
        Vota en cada categoría y apuesta quién gana.{preParty && bettable.length > 0 ? ` Apuestas: ${betsMade} de ${bettable.length}.` : ''}
      </p>

      {family.length > 0 && (
        <div className="mt-5">
          <SectionCard
            href="/mas-probable"
            title="¿Quién es más probable que…?"
            subtitle="Toda la familia es candidata"
            progress={familyOpen.length ? { done: familyDone, total: familyOpen.length } : null}
            gradient="fw-g0"
          />
        </div>
      )}

      {open.length > 0 && (
        <Group title="Categorías">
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
