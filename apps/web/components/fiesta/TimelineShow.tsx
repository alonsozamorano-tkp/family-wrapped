'use client';

import { useEffect, useRef, useState } from 'react';
import type { TimelineTvEvent } from '@fw/shared';
import { Avatar } from '../Avatar';
import { cn } from '../ui';

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MONTH_NAMES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
/** Un color por mes (para la etiqueta del mes y sus marcas en la línea). */
const MONTH_COLORS = ['#1ED760', '#F037A5', '#CDF564', '#4100F5', '#FF6437', '#2D46B9', '#F59B23', '#19E68C', '#E91429', '#9CF0E1', '#FFC864', '#B49BC8'];
const monthOf = (date: string) => Math.max(0, Math.min(11, Number(date.split('-')[1] ?? 1) - 1));

/** Número pseudoaleatorio estable (mismo día → mismas posiciones al recargar). */
function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

/** Lugares donde van apareciendo los comentarios (bordes de la pantalla, sin tapar el centro). */
const COMMENT_SLOTS: { x: number; y: number; side: 'l' | 'r' }[] = [
  { x: 2.5, y: 17, side: 'l' }, { x: 2.5, y: 39, side: 'l' }, { x: 2.5, y: 61, side: 'l' },
  { x: 2.5, y: 17, side: 'r' }, { x: 2.5, y: 39, side: 'r' }, { x: 2.5, y: 61, side: 'r' },
];
function commentPlaces(seed: string) {
  const rnd = seeded(seed);
  const order = COMMENT_SLOTS.map((_, i) => i).sort(() => rnd() - 0.5);
  return order.map((i) => ({ ...COMMENT_SLOTS[i]!, jx: rnd() * 4, jy: (rnd() - 0.5) * 6, tilt: (rnd() - 0.5) * 8 }));
}

/** Pide al navegador las fotos de los próximos días para que ya estén listas al llegar. */
function usePreload(urls: string[]) {
  const key = urls.join('|');
  useEffect(() => {
    for (const u of urls) {
      const img = new Image();
      img.decoding = 'async';
      img.src = u;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

/** Foto que aparece suave cuando terminó de cargar (mientras, se ve un brillo de "cargando"). */
function FadePhoto({ src, className, contain }: { src: string; className?: string; contain?: boolean }) {
  const [loaded, setLoaded] = useState(false);
  const ref = useRef<HTMLImageElement | null>(null);
  useEffect(() => {
    setLoaded(Boolean(ref.current?.complete && ref.current.naturalWidth));
  }, [src]);
  return (
    <div className={cn('relative overflow-hidden', className)}>
      {!loaded && <div className="fw-shimmer absolute inset-0" />}
      {contain && (
        // Fondo borroso con la misma foto, para que las fotos verticales no queden cortadas
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" aria-hidden className={cn('absolute inset-0 h-full w-full scale-110 object-cover blur-2xl transition-opacity duration-700', loaded ? 'opacity-60' : 'opacity-0')} />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={ref}
        src={src}
        alt=""
        onLoad={() => setLoaded(true)}
        className={cn('relative h-full w-full transition-opacity duration-700', contain ? 'object-contain' : 'object-cover', loaded ? 'opacity-100' : 'opacity-0')}
      />
    </div>
  );
}
/** Un día de la línea: uno o varios momentos (los del mismo día se muestran juntos, en collage). */
type Day = { date: string; events: TimelineTvEvent[]; comments: (TimelineTvEvent['comments'][number] & { on: string })[]; likes: number; likers: TimelineTvEvent['likers'] };

function groupByDay(events: TimelineTvEvent[]): Day[] {
  const days: Day[] = [];
  for (const e of events) {
    let d = days[days.length - 1];
    if (!d || d.date !== e.date) {
      d = { date: e.date, events: [], comments: [], likes: 0, likers: [] };
      days.push(d);
    }
    d.events.push(e);
    d.comments.push(...e.comments.map((c) => ({ ...c, on: e.title })));
    d.likes += e.likes;
    for (const m of e.likers) if (!d.likers.some((x) => x.id === m.id)) d.likers.push(m);
  }
  return days;
}

/** Posición, giro y "vaivén" de cada foto del collage (se ve desordenado pero ordenado). */
const TILTS = [-7, 5, -3, 8, -5, 4];
function collageLayout(n: number) {
  const shown = Math.min(n, 6);
  const rows = shown <= 3 ? 1 : 2;
  const perRow = Math.ceil(shown / rows);
  const size = rows === 1 ? (shown === 2 ? 34 : 27) : 23; // vw
  return Array.from({ length: shown }, (_, i) => {
    const row = Math.floor(i / perRow);
    const col = i % perRow;
    const inRow = row === rows - 1 ? shown - perRow * (rows - 1) : perRow;
    return {
      size,
      left: 50 + (col - (inRow - 1) / 2) * size * 0.92,
      top: rows === 1 ? 50 : 30 + row * 42,
      tilt: TILTS[i % TILTS.length]!,
      drift: 5 + (i % 3) * 1.3,
      delay: -i * 1.7,
    };
  });
}

function fmt(date: string) {
  const [, m, d] = date.split('-').map(Number);
  return `${d} ${MONTHS[(m ?? 1) - 1]}`;
}

/** Cuántos días distintos tiene la línea (para saber cuántos pasos hay). */
export const timelineDayCount = (events: TimelineTvEvent[]) => groupByDay(events).length;

/** Reloj local que parte de cero cada vez que cambia `key` (para animar cada diapositiva). */
function useLocalClock(key: string) {
  const [start, setStart] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setStart(Date.now());
    setNow(Date.now());
  }, [key]);
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(i);
  }, []);
  return Math.max(0, (now - start) / 1000);
}

/**
 * Tele: Nuestro 2026 como diapositivas. Nada avanza solo: cada "Siguiente" pasa al día siguiente.
 *   step -1 → portada · 0..n-1 → cada día (fotos, likes y comentarios que caen y se quedan)
 *   step n  → zoom out a todo el año y la frase que lo define
 */
export function TimelineShow({ events, step, yearPhrase }: { events: TimelineTvEvent[]; step: number; yearPhrase: string }) {
  const local = useLocalClock(String(step));
  // Fotos de los 2 días siguientes, precargadas (hook antes de cualquier return)
  const upcoming = groupByDay(events).slice(Math.max(0, step + 1), Math.max(0, step + 1) + 2);
  usePreload(upcoming.flatMap((d) => d.events.slice(0, 6).map((x) => x.photoUrl)));

  if (!events.length) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-10 text-center">
        <p className="text-4xl font-black text-white/60">Todavía no hay momentos en Nuestro 2026</p>
      </div>
    );
  }

  const days = groupByDay(events);
  if (step >= days.length) return <YearOverview days={days} phrase={yearPhrase} local={local} />;

  const idx = step;
  const focus = Math.max(0, Math.min(days.length - 1, idx));
  const day = days[focus]!;
  const e = day.events[0]!;
  const many = day.events.length > 1;
  const STEP = 300; // px entre puntos de la línea
  const month = monthOf(day.date);
  const monthChanged = focus === 0 || monthOf(days[focus - 1]!.date) !== month;
  // La cortina sale solo al cambiar de mes (entre días del mismo mes, la foto sale al tiro de la línea)
  const T = monthChanged ? 0.7 : 0.1;
  // Los comentarios van apareciendo ("pop") en lugares al azar y se quedan (los últimos 6)
  const places = commentPlaces(day.date);
  const shownComments = day.comments
    .map((c, i) => ({ c, i, place: places[i % places.length]! }))
    .filter(({ i }) => local >= T + 2.4 + i * 1.3)
    .slice(-places.length);

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden">
      <header className="z-10 pt-8 text-center">
        <h1 className="fw-title text-6xl font-black">Nuestro 2026</h1>
        <p className="mt-1 text-2xl text-white/60">
          {idx < 0 ? `${events.length} momentos · ${days.length} días para recordar` : `Día ${focus + 1} de ${days.length}`}
        </p>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center gap-12 px-16">
        {idx < 0 ? (
          <div className="anim-pop space-y-6 text-center">
            <p className="text-8xl">🎞️</p>
            <p className="text-5xl font-black">Recorramos el año, momento a momento</p>
          </div>
        ) : many ? (
          <Collage key={`c-${day.date}`} day={day} local={Math.max(0, local - T)} delay={T} />
        ) : (
          <>
            <div key={`img-${e.id}`} className="fw-from-line relative" style={{ animationDelay: `${T}s`, ['--rise' as string]: '36vh' }}>
              <FadePhoto src={e.photoUrl} contain className="h-[50vh] w-[42vw] rounded-[28px] border-4 border-white/90 bg-black/40 shadow-2xl" />
              {e.likes > 0 && local > T + 1.8 && (
                <div className="fw-heart-pop absolute -bottom-6 -right-6 flex items-center gap-2 rounded-full bg-[#F037A5] px-5 py-3 text-3xl font-black text-black shadow-xl">
                  ❤️ {e.likes}
                </div>
              )}
            </div>
            <div key={`txt-${e.id}`} className="anim-rise max-w-[34vw] text-left" style={{ animationDelay: `${T + 0.9}s` }}>
              <span className="inline-flex rounded-[12px] bg-[#1ED760] px-4 py-1.5 text-2xl font-black text-black">{fmt(e.date)}</span>
              <p className="mt-4 text-6xl font-black leading-tight">{e.title}</p>
              {e.author && (
                <p className="mt-4 flex items-center gap-3 text-2xl text-white/70">
                  <Avatar emoji={e.author.emoji} color={e.author.color} photo={e.author.photoUrl} size={44} /> lo subió {e.author.name}
                </p>
              )}
              {e.likers.length > 0 && local > T + 2.2 && <Likers likers={e.likers} />}
            </div>
          </>
        )}
      </main>

      {/* Comentarios: aparecen de golpe ("pop") en lugares al azar y se quedan */}
      {idx >= 0 &&
        shownComments.map(({ c, i, place }) => (
          <div
            key={`${day.date}-${i}`}
            className="pointer-events-none absolute z-30 max-w-[25vw]"
            style={{ top: `${place.y + place.jy}%`, [place.side === 'l' ? 'left' : 'right']: `${place.x + place.jx}%` }}
          >
            <div
              className="fw-comment-pop flex items-center gap-3 rounded-[20px] bg-white px-5 py-3 text-black shadow-2xl"
              style={{ ['--tilt' as string]: `${place.tilt}deg`, transformOrigin: place.side === 'l' ? 'left center' : 'right center' }}
            >
              {c.author && <Avatar emoji={c.author.emoji} color={c.author.color} photo={c.author.photoUrl} size={40} />}
              <div className="min-w-0 text-left">
                <p className="text-sm font-black text-black/60">
                  {c.author?.name ?? 'Alguien'}
                  {many && <span className="font-bold text-black/40"> · en “{c.on}”</span>}
                </p>
                <p className="text-2xl font-bold leading-snug">{c.text}</p>
              </div>
            </div>
          </div>
        ))}

      {/* Cortina solo al cambiar de mes: anuncia el mes nuevo */}
      {idx >= 0 && monthChanged && (
        <div key={`wipe-${day.date}`} className="pointer-events-none absolute inset-0 z-40 overflow-hidden">
          <div
            className="fw-day-wipe absolute inset-y-0 -left-[10%] -right-[10%] flex items-center justify-center"
            style={{ background: `linear-gradient(90deg, transparent, ${MONTH_COLORS[month]} 12%, ${MONTH_COLORS[month]} 88%, transparent)` }}
          >
            <div className="fw-day-wipe-text text-center text-black">
              <p className="text-[10rem] font-black uppercase leading-none">{MONTH_NAMES[month]}</p>
              <p className="mt-2 text-4xl font-black opacity-70">2026</p>
            </div>
          </div>
        </div>
      )}

      {/* La línea: se desliza para dejar el día actual al centro. Arriba, el mes en que vamos. */}
      <footer className="relative z-10 h-52 overflow-hidden">
        {idx >= 0 && (
          <div className="absolute left-1/2 top-2 z-20 -translate-x-1/2">
            <span
              key={`m-${month}`}
              className="fw-month-in inline-flex items-center gap-3 rounded-full px-7 py-2 text-3xl font-black uppercase tracking-[0.2em] text-black shadow-xl"
              style={{ background: MONTH_COLORS[month], ['--ring' as string]: MONTH_COLORS[month], animationDelay: `${monthChanged ? T : 0}s, ${monthChanged ? T : 0}s` }}
            >
              🗓️ {MONTH_NAMES[month]}
            </span>
          </div>
        )}
        <div className="absolute left-0 right-0 top-[7.5rem] h-1 bg-gradient-to-r from-transparent via-[#1ED760] to-transparent" />
        <div
          className="absolute top-[6rem] flex transition-transform duration-[1400ms] ease-in-out"
          style={{ left: '50%', transform: `translateX(${-focus * STEP - STEP / 2}px)` }}
        >
          {days.map((x, i) => {
            const m = monthOf(x.date);
            const newMonth = i === 0 || monthOf(days[i - 1]!.date) !== m;
            return (
              <div key={x.date} className="relative flex flex-col items-center" style={{ width: STEP }}>
                {newMonth && (
                  <span className="absolute -top-9 left-0 flex -translate-x-1/2 flex-col items-center">
                    <span className="rounded-full px-3 py-0.5 text-sm font-black uppercase text-black" style={{ background: MONTH_COLORS[m] }}>
                      {MONTHS[m]}
                    </span>
                    <span className="h-14 w-0.5" style={{ background: MONTH_COLORS[m] }} />
                  </span>
                )}
                <span
                  className={cn(
                    'flex h-12 w-12 items-center justify-center rounded-full border-4 text-lg font-black transition-all duration-700',
                    idx >= 0 && i === focus ? 'scale-125 border-[#CDF564] bg-[#1ED760] text-black' : idx >= 0 && i < focus ? 'border-[#1ED760] bg-[#0B4D25]' : 'border-white/30 bg-black',
                  )}
                >
                  {x.events.length > 1 ? x.events.length : ''}
                </span>
                <span className={cn('mt-3 text-xl font-black', idx >= 0 && i === focus ? 'text-white' : 'text-white/40')}>{fmt(x.date)}</span>
              </div>
            );
          })}
        </div>
      </footer>
    </div>
  );
}

/** Final: la línea entera se aleja (zoom out) con todas las fotos, y aparece la frase del año. */
function YearOverview({ days, phrase, local }: { days: Day[]; phrase: string; local: number }) {
  const photos = days.flatMap((d) => d.events.map((e) => e.photoUrl)).slice(0, 48);
  const zoomed = local > 0.3;
  return (
    <div className="relative flex h-dvh flex-col items-center justify-center overflow-hidden">
      {/* Mosaico de todas las fotos del año, alejándose */}
      <div
        className="absolute inset-0 grid content-center gap-3 p-10 transition-all duration-[2200ms] ease-out"
        style={{
          gridTemplateColumns: `repeat(${Math.min(8, Math.max(3, Math.ceil(Math.sqrt(photos.length * 1.6))))}, minmax(0, 1fr))`,
          transform: zoomed ? 'scale(0.82)' : 'scale(1.6)',
          opacity: zoomed ? 0.35 : 1,
          filter: local > 2 ? 'blur(2px)' : 'none',
        }}
      >
        {photos.map((src, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} src={src} alt="" className="aspect-[4/3] w-full rounded-[10px] object-cover" />
        ))}
      </div>
      {/* La línea completa, de enero a diciembre */}
      <div className="absolute bottom-16 left-[6vw] right-[6vw] z-10">
        <div className="relative h-1 rounded-full bg-[#1ED760]" />
        <div className="relative -mt-3 flex justify-between">
          {days.map((d, i) => (
            <span
              key={d.date}
              className="h-5 w-5 rounded-full border-2 border-[#CDF564] bg-[#1ED760] transition-all duration-500"
              style={{ opacity: local > 0.6 + i * 0.04 ? 1 : 0, transform: `scale(${local > 0.6 + i * 0.04 ? 1 : 0.2})` }}
            />
          ))}
        </div>
        <div className="mt-3 flex justify-between text-lg font-black text-white/60">
          <span>{fmt(days[0]!.date)}</span>
          <span>{days.length} días · {days.reduce((a, d) => a + d.events.length, 0)} momentos</span>
          <span>{fmt(days[days.length - 1]!.date)}</span>
        </div>
      </div>
      {local > 2.2 && (
        <div className="anim-pop z-20 max-w-[80vw] space-y-4 rounded-[32px] bg-black/60 px-14 py-10 text-center backdrop-blur">
          <p className="text-2xl font-extrabold uppercase tracking-[0.3em] text-white/60">El 2026 en una frase</p>
          <p className="fw-title text-7xl font-black leading-tight">{phrase}</p>
        </div>
      )}
    </div>
  );
}

function Likers({ likers }: { likers: TimelineTvEvent['likers'] }) {
  return (
    <div className="mt-5 flex flex-wrap items-center gap-1.5">
      {likers.slice(0, 12).map((m, i) => (
        <span key={m.id} className="fw-heart-pop" style={{ animationDelay: `${i * 0.12}s` }}>
          <Avatar emoji={m.emoji} color={m.color} photo={m.photoUrl} size={36} />
        </span>
      ))}
      <span className="ml-2 text-lg text-white/50">le dieron like</span>
    </div>
  );
}

/** Varios momentos del mismo día: fotos tipo polaroid que entran de a una y flotan. */
function Collage({ day, local, delay }: { day: Day; local: number; delay: number }) {
  const slots = collageLayout(day.events.length);
  const extra = day.events.length - slots.length;
  return (
    <div className="relative h-full w-full">
      <div className="anim-rise absolute left-1/2 top-0 z-20 -translate-x-1/2 text-center" style={{ animationDelay: `${delay}s` }}>
        <span className="inline-flex rounded-[12px] bg-[#1ED760] px-4 py-1.5 text-2xl font-black text-black">{fmt(day.date)}</span>
        <p className="mt-1 text-xl font-bold text-white/60">
          {day.events.length} momentos ese día{day.likes > 0 && local > 2 ? ` · ❤️ ${day.likes}` : ''}
        </p>
      </div>
      {slots.map((p, i) => {
        const ev = day.events[i]!;
        return (
          <div
            key={ev.id}
            className="absolute"
            style={{ left: `${p.left}%`, top: `${p.top}%`, width: `${p.size}vw`, transform: 'translate(-50%, -50%)', zIndex: 10 + i }}
          >
            {/* Cada polaroid sale de la línea, de a una */}
            <div className="fw-from-line" style={{ animationDelay: `${delay + 0.2 + i * 0.9}s`, ['--rise' as string]: `${Math.round(70 - p.top * 0.6)}vh` }}>
              <div
                className="fw-collage"
                style={{ ['--tilt' as string]: `${p.tilt}deg`, animationDuration: `${p.drift}s`, animationDelay: `${p.delay}s` }}
              >
                <div className="rounded-[10px] bg-white p-2.5 pb-3 shadow-[0_20px_50px_rgba(0,0,0,0.6)]">
                  <div className="relative">
                    <FadePhoto src={ev.photoUrl} className="aspect-[4/3] w-full rounded-[4px] bg-black/10" />
                    {/* Los likes van dentro de la foto, para que la otra foto no los tape */}
                    {ev.likes > 0 && local > 1.9 + i * 0.9 && (
                      <span className="fw-heart-pop absolute bottom-2 right-2 rounded-full bg-[#F037A5] px-3 py-1 text-[1.3vw] font-black leading-tight text-black shadow-lg">❤️ {ev.likes}</span>
                    )}
                  </div>
                  <p className="mt-2 truncate px-1 text-center text-[1.4vw] font-black leading-tight text-black">{ev.title}</p>
                  {ev.author && <p className="truncate px-1 text-center text-[0.95vw] font-bold text-black/50">{ev.author.name}</p>}
                </div>
              </div>
            </div>
          </div>
        );
      })}
      {extra > 0 && (
        <span className="absolute bottom-2 right-8 rounded-full bg-white/15 px-4 py-2 text-2xl font-black">+{extra} más</span>
      )}
    </div>
  );
}
