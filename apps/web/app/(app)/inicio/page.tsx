'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { HomeData, NewsData, Recommendation } from '@fw/shared';
import { CategoryCard, TitleLabel } from '@/components/CategoryCard';
import { Countdown } from '@/components/Countdown';
import { SectionCard } from '@/components/SectionCard';
import { Badge, cn, ErrorBox, Loading } from '@/components/ui';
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
        {pct >= 100 ? '¡Completaste todo! Solo queda esperar la fiesta.' : 'Votar, apostar y completar tus datos.'}
      </p>
    </div>
  );
}

const KIND_LABEL: Record<Recommendation['kind'], string> = {
  vote: 'Votar',
  question: 'Completar dato',
  music: 'Tu música',
  photo: 'Tu foto',
  bet: 'Apostar',
};

/** "Novedades": lo que no has visto (premios nuevos, opciones nuevas, momentos nuevos). Se carga aparte. */
function NewsCard() {
  const { data } = useApi<NewsData>('/api/news', { refresh: 30000 });
  if (!data || (data.categories.length === 0 && data.timeline === 0)) return null;
  const cats = data.categories.slice(0, 4);
  const more = data.categories.length - cats.length;
  return (
    <section className="rounded-[22px] bg-[#121212] p-4 pl-0">
      <div className="space-y-3">
        <span className="-ml-2.5 flex items-center gap-2">
          <TitleLabel size="lg">Novedades</TitleLabel>
          <span className="rounded-full bg-[#CDF564] px-2 py-0.5 text-xs font-black text-black">{data.categories.length + (data.timeline ? 1 : 0)}</span>
        </span>
        {data.timeline > 0 && (
          <Link href="/linea" className="ml-4 mr-3 flex items-center gap-3 rounded-[14px] bg-black p-3 transition active:scale-[0.98]">
            <span className="text-2xl">🗓️</span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{data.timeline === 1 ? '1 momento nuevo' : `${data.timeline} momentos nuevos`} en Nuestro 2026</span>
              <span className="block text-xs text-white/55">Dale like o comenta</span>
            </span>
            <span className="text-xl font-black text-[#1ED760]">→</span>
          </Link>
        )}
        {cats.length > 0 && (
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 pl-5 pr-3">
            {cats.map((c) => (
              <CategoryCard
                key={c.categoryId}
                href={`/c/${c.categoryId}`}
                title={c.title}
                coverUrl={c.cover}
                gradientIndex={c.categoryId}
                topLeft={
                  <Badge tone={c.isNew ? 'green' : 'amber'}>
                    {c.isNew ? 'Nuevo premio' : `+${c.newOptions} ${c.newOptions === 1 ? 'opción' : 'opciones'}${c.voted ? ' · ya votaste' : ''}`}
                  </Badge>
                }
              />
            ))}
          </div>
        )}
        {more > 0 && (
          <Link href="/premios" className="ml-5 block text-sm font-bold text-white/60 underline">
            Ver {more} más en Premios
          </Link>
        )}
      </div>
    </section>
  );
}

/** "Te recomendamos por hacer": un dato que falta + 2 categorías para votar. Se carga aparte. */
function RecommendationCard() {
  const { data } = useApi<{ items: Recommendation[] }>('/api/recommendation');
  if (!data) return <div className="h-44 animate-pulse rounded-[22px] bg-white/[0.06]" />;
  if (!data.items.length) return null;
  const cats = data.items.filter((r) => r.categoryId);
  const rows = data.items.filter((r) => !r.categoryId);
  return (
    <section className="fw-anim-border rounded-[22px] p-[3px]">
      <div className="space-y-3 rounded-[19px] bg-black p-4 pl-0">
        <span className="-ml-2.5 flex">
          <TitleLabel size="lg">Te recomendamos por hacer</TitleLabel>
        </span>
        {rows.length > 0 && (
          <ul className="space-y-2 pl-4">
            {rows.map((r) => (
              <li key={`${r.kind}-${r.href}`}>
                <Link href={r.href} className="flex items-center gap-3 rounded-[14px] bg-[#121212] p-3 transition active:scale-[0.98]">
                  <span className="min-w-0 flex-1">
                    <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#CDF564]">{KIND_LABEL[r.kind]}</span>
                    <span className="block truncate font-bold">{r.title}</span>
                    <span className="block truncate text-xs text-white/55">{r.subtitle}</span>
                  </span>
                  <span className="text-xl font-black text-[#1ED760]">→</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {cats.length > 0 && (
          // Las categorías se muestran con la misma tarjeta que en Premios.
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 pl-5 pr-3">
            {cats.map((r) => (
              <CategoryCard
                key={`${r.kind}-${r.categoryId}`}
                href={r.href}
                title={r.title}
                coverUrl={r.coverUrl ?? null}
                gradientIndex={r.categoryId!}
                topLeft={
                  <span className="flex flex-col items-start gap-1">
                    {(r.actions ?? [r.kind as 'vote' | 'bet']).map((a) => (
                      <Badge key={a} tone={a === 'vote' ? 'amber' : 'red'}>
                        {KIND_LABEL[a]}
                      </Badge>
                    ))}
                  </span>
                }
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/**
 * Va rotando las fotos de la familia: cada tarjeta parte en una distinta y cambia a su propio ritmo
 * (así nunca cambian todas a la vez ni muestran la misma foto).
 */
function useRotatingPick(list: string[] | undefined, slot: number, everyMs: number) {
  const [order, setOrder] = useState<string[] | null>(null);
  const [tick, setTick] = useState(0);
  const key = list?.join('|');
  useEffect(() => {
    if (!list) return;
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j]!, a[i]!];
    }
    setOrder(a);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    if (!order || order.length < 2) return;
    const t = setInterval(() => setTick((x) => x + 1), everyMs);
    return () => clearInterval(t);
  }, [order, everyMs]);
  if (!order || !order.length) return null;
  return order[(tick + slot) % order.length]!;
}

/** Elige una foto al azar una sola vez (no cambia con las recargas del inicio). */
function useRandomPick(list: string[] | undefined) {
  const [pick, setPick] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    if (list === undefined || pick !== undefined) return;
    setPick(list.length ? list[Math.floor(Math.random() * list.length)]! : null);
  }, [list, pick]);
  return pick ?? null;
}

/** Aviso de la función nueva: super like (2) y caca (ilimitadas) en las nominaciones. */
function ReactionsFeatureCard() {
  return (
    <Link href="/premios" className="mt-4 block rounded-[22px] bg-[#121212] p-4 transition active:scale-[0.99]">
      <span className="flex items-center gap-2">
        <span className="rounded-md bg-[#CDF564] px-1.5 py-0.5 text-[10px] font-black uppercase text-black">Nuevo</span>
        <span className="text-sm font-black">Super like y caca en las nominaciones</span>
      </span>
      <span className="mt-1 block text-xs text-white/70">
        ¡Califica las nominaciones para descubrir quién sabe nominar y quién no! Toca la tarjeta de una nominación para verla en grande.
      </span>
      <span className="mt-3 grid grid-cols-2 gap-2">
        <span className="flex items-center gap-2 rounded-[14px] bg-[#2D46B9]/40 p-2.5">
          <span className="fw-heart-pop text-3xl leading-none">🌟</span>
          <span className="text-xs leading-tight">
            <b className="block text-sm">Super like</b>
            Solo 2: para las más creativas
          </span>
        </span>
        <span className="flex items-center gap-2 rounded-[14px] bg-[#7A4A1E]/50 p-2.5">
          <span className="fw-heart-pop text-3xl leading-none" style={{ animationDelay: '0.2s' }}>💩</span>
          <span className="text-xs leading-tight">
            <b className="block text-sm">Caca</b>
            Ilimitadas: para las malas
          </span>
        </span>
      </span>
    </Link>
  );
}

export default function HomePage() {
  const router = useRouter();
  const { data, error, reload } = useApi<HomeData>('/api/home', { refresh: 15000 });
  const unlocked = data?.party.unlocked;
  // Premios, Mis números y Nuestro 2026 usan las fotos de la familia (Admin → Fotos de la app)
  const familyCover = useRotatingPick(data?.covers.family, 0, 7000);
  const numbersCover = useRotatingPick(data?.covers.family, 1, 8000);
  const timelineCover = useRotatingPick(data?.covers.family, 2, 9000);
  const myCover = useRandomPick(data?.covers.mine);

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

      {/* Novedad: super like y caca en las nominaciones */}
      {!data.betsLocked && <ReactionsFeatureCard />}

      {/* En una prueba (solo testers) todo sigue disponible: se ocultan solo con la fiesta real */}
      {!data.betsLocked && <CompletionBar value={data.completion} />}

      <div className="mt-6 space-y-4">
        <SectionCard href="/premios" title="Premios" subtitle="Vota, nomina y apuesta" progress={null} gradient="fw-g4" cover={familyCover} />
        <SectionCard href="/yo" title="Yo" subtitle="Tus datos, tu música y tus fotos" progress={null} gradient="fw-g5 fw-speed-1" cover={myCover} />
        <SectionCard href="/numeros" title="Mis números del 2026" subtitle="Fiestas, viajes, éxitos y desastres del año" progress={null} gradient="fw-g6 fw-speed-2" cover={numbersCover} />
        <SectionCard href="/linea" title="Nuestro 2026" subtitle="Los momentos del 2026: likes y comentarios" progress={null} gradient="fw-g7 fw-speed-3" cover={timelineCover} />
        {!data.betsLocked && <NewsCard />}
        {!data.betsLocked && <RecommendationCard />}
      </div>
    </main>
  );
}
