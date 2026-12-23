'use client';

import { useEffect, useState, type ReactNode } from 'react';
import type { MediaItem, ProfileItem } from '@fw/shared';
import { BetTag } from './BetStrip';
import { cn } from './ui';

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** Número que sube de 0 al valor (animación al aparecer o cambiar). */
function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const dur = 900;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(value * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  const decimals = Number.isInteger(value) ? 0 : 1;
  return <>{shown.toLocaleString('es-CL', { maximumFractionDigits: decimals, minimumFractionDigits: decimals })}</>;
}

export type Answer = { num: number | null; text: string; media?: MediaItem | null };

export const hasAnswer = (a: Answer | undefined) => !!a && (a.num !== null || a.text.trim() !== '');

/**
 * Tarjeta de "Mis números del 2026": la pregunta y, abajo, tu respuesta.
 * Sin responder: borde de colores en movimiento y "Responder".
 * Respondida: borde verde, respuesta grande con animación y ✓ (se puede cambiar tocándola).
 */
export function NumberCard({ q, answer, bet = null, onOpen }: { q: ProfileItem; answer: Answer | undefined; bet?: number | null; onOpen: () => void }) {
  const done = hasAnswer(answer);
  const a = answer ?? { num: null, text: '' };
  const key = `${a.num}-${a.text}`; // al cambiar la respuesta, la animación se repite

  let value: ReactNode = null;
  if (done) {
    if (q.kind === 'number' && a.num !== null) {
      value = (
        <span className="flex items-baseline gap-1.5">
          <span className="fw-answer text-4xl font-black tabular-nums leading-none">
            <CountUp value={a.num} />
          </span>
          {q.unit && <span className="text-xs font-bold text-white/60">{q.unit}</span>}
        </span>
      );
    } else if (q.kind === 'photo') {
      // eslint-disable-next-line @next/next/no-img-element
      value = <img src={a.text} alt="" className="h-20 w-full rounded-[12px] object-cover" />;
    } else if (q.kind === 'choice') {
      value = <span className="inline-flex rounded-[10px] bg-[#CDF564] px-2.5 py-1 text-sm font-black text-black">{a.text}</span>;
    } else if (q.kind === 'song') {
      value = (
        <span className="flex items-center gap-2">
          {a.media?.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={a.media.image} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
          )}
          <span className="min-w-0">
            <span className="fw-answer line-clamp-2 block text-base font-black leading-tight">{a.media?.title ?? a.text}</span>
            {a.media?.subtitle && <span className="block truncate text-xs text-white/60">{a.media.subtitle}</span>}
          </span>
        </span>
      );
    } else if (q.kind === 'date') {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(a.text);
      value = <span className="fw-answer text-xl font-black">{m ? `${Number(m[3])} de ${MONTHS[Number(m[2]) - 1]}` : a.text}</span>;
    } else {
      value = <span className="fw-answer line-clamp-3 text-lg font-black leading-tight">“{a.text}”</span>;
    }
  }

  return (
    <button
      type="button"
      id={`q-${q.id}`}
      onClick={onOpen}
      className={cn('scroll-mt-24 rounded-[20px] p-[3px] text-left transition active:scale-[0.97]', done ? 'fw-anim-border-done' : 'fw-anim-border-todo')}
    >
      <span className={cn('flex h-full min-h-40 flex-col gap-3 rounded-[17px] p-3.5', done ? 'bg-[#0B1F12]' : 'bg-black')}>
        <span className="flex items-start justify-between gap-2">
          <span className="text-sm font-extrabold leading-snug text-white/90">{q.prompt}</span>
          {bet !== null && q.kind === 'number' && <BetTag small label="" />}
          {done && (
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1ED760] text-xs font-black text-black" aria-label="Respondida">
              ✓
            </span>
          )}
        </span>
        <span className="mt-auto">
          {done ? (
            <span key={key} className="fw-answer-in block">
              {value}
            </span>
          ) : (
            <span className="flex items-center gap-2 text-sm font-extrabold text-[#CDF564]">
              <span className="fw-pulse flex h-7 w-7 items-center justify-center rounded-[9px] bg-[#CDF564] text-lg leading-none text-black">+</span>
              Responder
            </span>
          )}
        </span>
      </span>
    </button>
  );
}
