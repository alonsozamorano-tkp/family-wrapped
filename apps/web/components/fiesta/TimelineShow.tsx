'use client';

import { useEffect, useState } from 'react';
import type { TimelineTvEvent } from '@fw/shared';
import { Avatar } from '../Avatar';
import { cn } from '../ui';

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const INTRO = 3.5;
/** Segundos por evento (más si tiene muchos comentarios) */
const durationOf = (e: TimelineTvEvent) => 8 + Math.min(6, e.comments.length) * 1.2;

function fmt(date: string) {
  const [, m, d] = date.split('-').map(Number);
  return `${d} ${MONTHS[(m ?? 1) - 1]}`;
}

/**
 * Tele: la línea del año recorre lentamente cada momento (foto, nombre y fecha),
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
        <p className="text-4xl font-black text-white/60">Todavía no hay momentos en la línea del año</p>
      </div>
    );
  }

  // ¿En qué evento vamos?
  let acc = INTRO;
  let idx = -1;
  let local = 0;
  for (let i = 0; i < events.length; i++) {
    const d = durationOf(events[i]!);
    if (t >= acc && t < acc + d) {
      idx = i;
      local = t - acc;
      break;
    }
    acc += d;
  }
  const finished = t >= acc && idx === -1 && t > INTRO;
  const focus = finished ? events.length - 1 : Math.max(0, idx);
  const e = events[focus]!;
  const STEP = 300; // px entre puntos de la línea

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden">
      <header className="z-10 pt-8 text-center">
        <h1 className="fw-title text-6xl font-black">Línea del año</h1>
        <p className="mt-1 text-2xl text-white/60">{finished ? '¡Qué año!' : idx < 0 ? 'Recorramos el 2026…' : `${focus + 1} de ${events.length}`}</p>
      </header>

      {/* Evento actual */}
      <main className="relative z-10 flex flex-1 items-center justify-center gap-12 px-16">
        {idx >= 0 || finished ? (
          <>
            <div key={`img-${e.id}`} className="anim-pop relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={e.photoUrl} alt="" className="max-h-[48vh] max-w-[46vw] rounded-[28px] border-4 border-white/90 object-cover shadow-2xl" />
              {/* Likes */}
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
              {e.likers.length > 0 && local > 2 && (
                <div className="mt-5 flex flex-wrap items-center gap-1.5">
                  {e.likers.slice(0, 12).map((m, i) => (
                    <span key={m.id} className="fw-heart-pop" style={{ animationDelay: `${i * 0.12}s` }}>
                      <Avatar emoji={m.emoji} color={m.color} photo={m.photoUrl} size={36} />
                    </span>
                  ))}
                  <span className="ml-2 text-lg text-white/50">le dieron like</span>
                </div>
              )}
            </div>
          </>
        ) : (
          <p className="anim-pop text-5xl font-black text-white/70">🎞️</p>
        )}
      </main>

      {/* Comentarios: caen desde arriba como mensajes */}
      {idx >= 0 && (
        <div className="pointer-events-none absolute inset-x-0 top-36 z-20 flex flex-col items-center gap-3">
          {e.comments.map((c, i) => {
            const at = 2.2 + i * 1.2;
            if (local < at || local > at + 5.5) return null;
            return (
              <div
                key={`${e.id}-${i}`}
                className={cn('fw-bubble flex max-w-[60vw] items-center gap-3 rounded-[20px] bg-white px-5 py-3 text-black shadow-2xl', i % 2 ? 'translate-x-24' : '-translate-x-24')}
              >
                {c.author && <Avatar emoji={c.author.emoji} color={c.author.color} photo={c.author.photoUrl} size={40} />}
                <div className="text-left">
                  <p className="text-sm font-black text-black/60">{c.author?.name ?? 'Alguien'}</p>
                  <p className="text-2xl font-bold leading-snug">{c.text}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* La línea: se desliza para dejar el evento actual al centro */}
      <footer className="relative z-10 h-40 overflow-hidden">
        <div className="absolute left-0 right-0 top-14 h-1 bg-gradient-to-r from-transparent via-[#1ED760] to-transparent" />
        <div
          className="absolute top-8 flex transition-transform duration-[1400ms] ease-in-out"
          style={{ left: '50%', transform: `translateX(${-focus * STEP - STEP / 2}px)` }}
        >
          {events.map((x, i) => (
            <div key={x.id} className="flex flex-col items-center" style={{ width: STEP }}>
              <span
                className={cn(
                  'h-12 w-12 rounded-full border-4 transition-all duration-700',
                  i === focus ? 'scale-125 border-[#CDF564] bg-[#1ED760]' : i < focus ? 'border-[#1ED760] bg-[#0B4D25]' : 'border-white/30 bg-black',
                )}
              />
              <span className={cn('mt-3 text-xl font-black', i === focus ? 'text-white' : 'text-white/40')}>{fmt(x.date)}</span>
            </div>
          ))}
        </div>
      </footer>
    </div>
  );
}
