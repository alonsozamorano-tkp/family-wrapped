'use client';

import { useEffect, useState } from 'react';
import type { TimelineTvEvent } from '@fw/shared';
import { Avatar } from '../Avatar';
import { cn } from '../ui';

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const INTRO = 3.5;
/** Un día de la línea: uno o varios momentos (los del mismo día se muestran juntos, en collage). */
type Day = { date: string; events: TimelineTvEvent[]; comments: (TimelineTvEvent['comments'][number] & { on: string })[]; likes: number; likers: TimelineTvEvent['likers'] };
/** Segundos por día: 8 s, +2,5 s por cada foto extra, +1,2 s por comentario (máx. 6). */
const durationOf = (d: Day) => 8 + Math.min(5, d.events.length - 1) * 2.5 + Math.min(6, d.comments.length) * 1.2;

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

/**
 * Tele: Nuestro 2026 recorre lentamente cada momento (foto, nombre y fecha),
 * con sus likes y los comentarios cayendo desde arriba como mensajes.
 */
export function TimelineShow({ events, startedAt }: { events: TimelineTvEvent[]; startedAt: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(i);
  }, []);
  const t = Math.max(0, (now - Date.parse(startedAt)) / 1000);

  if (!events.length) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-10 text-center">
        <p className="text-4xl font-black text-white/60">Todavía no hay momentos en Nuestro 2026</p>
      </div>
    );
  }

  const days = groupByDay(events);

  // ¿En qué día vamos?
  let acc = INTRO;
  let idx = -1;
  let local = 0;
  for (let i = 0; i < days.length; i++) {
    const d = durationOf(days[i]!);
    if (t >= acc && t < acc + d) {
      idx = i;
      local = t - acc;
      break;
    }
    acc += d;
  }
  const finished = t >= acc && idx === -1 && t > INTRO;
  const focus = finished ? days.length - 1 : Math.max(0, idx);
  const day = days[focus]!;
  const e = day.events[0]!;
  const many = day.events.length > 1;
  const STEP = 300; // px entre puntos de la línea

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden">
      <header className="z-10 pt-8 text-center">
        <h1 className="fw-title text-6xl font-black">Nuestro 2026</h1>
        <p className="mt-1 text-2xl text-white/60">
          {finished ? '¡Qué año!' : idx < 0 ? 'Recorramos el 2026…' : `${events.length} momentos · día ${focus + 1} de ${days.length}`}
        </p>
      </header>

      {/* Día actual */}
      <main className="relative z-10 flex flex-1 items-center justify-center gap-12 px-16">
        {idx < 0 && !finished ? (
          <p className="anim-pop text-5xl font-black text-white/70">🎞️</p>
        ) : many ? (
          <Collage key={`c-${day.date}`} day={day} local={local} />
        ) : (
          <>
            <div key={`img-${e.id}`} className="anim-pop relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={e.photoUrl} alt="" className="max-h-[48vh] max-w-[46vw] rounded-[28px] border-4 border-white/90 object-cover shadow-2xl" />
              {e.likes > 0 && local > 1.5 && (
                <div className="fw-heart-pop absolute -bottom-6 -right-6 flex items-center gap-2 rounded-full bg-[#F037A5] px-5 py-3 text-3xl font-black text-black shadow-xl">
                  ❤️ {e.likes}
                </div>
              )}
            </div>
            <div key={`txt-${e.id}`} className="anim-rise max-w-[36vw] text-left">
              <span className="inline-flex rounded-[12px] bg-[#1ED760] px-4 py-1.5 text-2xl font-black text-black">{fmt(e.date)}</span>
              <p className="mt-4 text-6xl font-black leading-tight">{e.title}</p>
              {e.author && (
                <p className="mt-4 flex items-center gap-3 text-2xl text-white/70">
                  <Avatar emoji={e.author.emoji} color={e.author.color} photo={e.author.photoUrl} size={44} /> lo subió {e.author.name}
                </p>
              )}
              {e.likers.length > 0 && local > 2 && <Likers likers={e.likers} />}
            </div>
          </>
        )}
      </main>

      {/* Comentarios: caen desde arriba como mensajes */}
      {idx >= 0 && (
        <div className="pointer-events-none absolute inset-x-0 top-36 z-30 flex flex-col items-center gap-3">
          {day.comments.map((c, i) => {
            const at = 2.2 + i * 1.2;
            if (local < at || local > at + 5.5) return null;
            return (
              <div
                key={`${day.date}-${i}`}
                className={cn('fw-bubble flex max-w-[60vw] items-center gap-3 rounded-[20px] bg-white px-5 py-3 text-black shadow-2xl', i % 2 ? 'translate-x-24' : '-translate-x-24')}
              >
                {c.author && <Avatar emoji={c.author.emoji} color={c.author.color} photo={c.author.photoUrl} size={40} />}
                <div className="text-left">
                  <p className="text-sm font-black text-black/60">
                    {c.author?.name ?? 'Alguien'}
                    {many && <span className="font-bold text-black/40"> · en “{c.on}”</span>}
                  </p>
                  <p className="text-2xl font-bold leading-snug">{c.text}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* La línea: se desliza para dejar el día actual al centro */}
      <footer className="relative z-10 h-40 overflow-hidden">
        <div className="absolute left-0 right-0 top-14 h-1 bg-gradient-to-r from-transparent via-[#1ED760] to-transparent" />
        <div
          className="absolute top-8 flex transition-transform duration-[1400ms] ease-in-out"
          style={{ left: '50%', transform: `translateX(${-focus * STEP - STEP / 2}px)` }}
        >
          {days.map((x, i) => (
            <div key={x.date} className="flex flex-col items-center" style={{ width: STEP }}>
              <span
                className={cn(
                  'flex h-12 w-12 items-center justify-center rounded-full border-4 text-lg font-black transition-all duration-700',
                  i === focus ? 'scale-125 border-[#CDF564] bg-[#1ED760] text-black' : i < focus ? 'border-[#1ED760] bg-[#0B4D25]' : 'border-white/30 bg-black',
                )}
              >
                {x.events.length > 1 ? x.events.length : ''}
              </span>
              <span className={cn('mt-3 text-xl font-black', i === focus ? 'text-white' : 'text-white/40')}>{fmt(x.date)}</span>
            </div>
          ))}
        </div>
      </footer>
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
function Collage({ day, local }: { day: Day; local: number }) {
  const slots = collageLayout(day.events.length);
  const extra = day.events.length - slots.length;
  return (
    <div className="relative h-full w-full">
      <div className="anim-rise absolute left-1/2 top-0 z-20 -translate-x-1/2 text-center">
        <span className="inline-flex rounded-[12px] bg-[#1ED760] px-4 py-1.5 text-2xl font-black text-black">{fmt(day.date)}</span>
        <p className="mt-1 text-xl font-bold text-white/60">
          {day.events.length} momentos ese día{day.likes > 0 && local > 2 ? ` · ❤️ ${day.likes}` : ''}
        </p>
      </div>
      {slots.map((p, i) => {
        const ev = day.events[i]!;
        const visible = local > 0.4 + i * 0.9;
        return (
          <div
            key={ev.id}
            className="absolute"
            style={{ left: `${p.left}%`, top: `${p.top}%`, width: `${p.size}vw`, transform: 'translate(-50%, -50%)', zIndex: 10 + i }}
          >
            <div
              className={cn('fw-collage transition-all duration-700', visible ? 'scale-100 opacity-100' : 'scale-50 opacity-0')}
              style={{ ['--tilt' as string]: `${p.tilt}deg`, animationDuration: `${p.drift}s`, animationDelay: `${p.delay}s` }}
            >
              <div className="rounded-[10px] bg-white p-2.5 pb-3 shadow-[0_20px_50px_rgba(0,0,0,0.6)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ev.photoUrl} alt="" className="aspect-[4/3] w-full rounded-[4px] object-cover" />
                <p className="mt-2 truncate px-1 text-center text-[1.4vw] font-black leading-tight text-black">{ev.title}</p>
                {ev.author && <p className="truncate px-1 text-center text-[0.95vw] font-bold text-black/50">{ev.author.name}</p>}
              </div>
              {ev.likes > 0 && local > 2 + i * 0.9 && (
                <span className="fw-heart-pop absolute -right-3 -top-3 rounded-full bg-[#F037A5] px-3 py-1 text-xl font-black text-black shadow-lg">❤️ {ev.likes}</span>
              )}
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
