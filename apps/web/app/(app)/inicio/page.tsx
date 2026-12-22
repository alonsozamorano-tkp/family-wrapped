'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import type { HomeData, Recommendation } from '@fw/shared';
import { TitleLabel } from '@/components/CategoryCard';
import { Countdown } from '@/components/Countdown';
import { SectionCard } from '@/components/SectionCard';
import { cn, ErrorBox, Loading } from '@/components/ui';
import { useApi } from '@/lib/client';
import { formatDate } from '@/lib/format';

/** Barra de completitud: % de cosas hechas antes de la fiesta. */
function CompletionBar({ value }: { value: number }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="mt-5 rounded-[20px] bg-[#121212] p-4">
      <div className="flex items-baseline justify-between">
        <span className="text-sm font-extrabold">Tu avance antes de la fiesta</span>
        <span className="text-2xl font-black tabular-nums text-[#1ED760]">{pct}%</span>
      </div>
      <div className="mt-3 h-3 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#0B4D25] via-[#1ED760] to-[#CDF564] transition-[width] duration-700"
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="mt-2 text-xs text-white/50">
        {pct >= 100 ? '¡Completaste todo! Solo queda esperar la fiesta.' : 'Votos, tu perfil, tu música y una foto.'}
      </p>
    </div>
  );
}

/** Recomendación: algo pendiente al azar. Se carga aparte para no demorar el inicio. */
function RecommendationCard() {
  const { data } = useApi<{ item: Recommendation | null }>('/api/recommendation');
  if (!data) {
    return <div className="h-28 animate-pulse rounded-[20px] bg-white/[0.06]" />;
  }
  if (!data.item) return null;
  const r = data.item;
  return (
    <Link href={r.href} className="fw-anim-border block rounded-[22px] p-[3px] transition active:scale-[0.98]">
      <span className="flex min-h-24 flex-col justify-end rounded-[19px] bg-black p-4 pl-0">
        <span className="pl-4 text-xs font-extrabold uppercase tracking-[0.2em] text-[#CDF564]">Te recomendamos</span>
        <span className="-ml-2.5 mt-2 flex">
          <TitleLabel size="lg">{r.title}</TitleLabel>
        </span>
        <span className="mt-2 pl-4 text-sm text-white/70">{r.subtitle} →</span>
      </span>
    </Link>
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

      {!data.party.unlocked && <CompletionBar value={data.completion} />}

      <div className="mt-6 space-y-4">
        <SectionCard href="/premios" title="Premios" subtitle="Vota, nomina y apuesta en cada categoría" progress={null} gradient="fw-g1" />
        <SectionCard href="/yo" title="Yo del 2026" subtitle="Tus datos, tu año, tu música y tus fotos" progress={null} gradient="fw-g2" />
        {!data.party.unlocked && <RecommendationCard />}
      </div>
    </main>
  );
}
