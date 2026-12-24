'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import type { ProgressRow } from '@fw/shared';
import { Avatar } from '../Avatar';
import { cn } from '../ui';
import { Confetti } from './FinalShow';

/**
 * "¿Quién usó más la app?": barras de progreso de todos, de menor (abajo) a mayor (arriba).
 * La cámara parte abajo con los que menos completaron y va subiendo mientras se llenan las barras.
 * Al final, el ganador (si hay empate en %, desempatan comentarios + nominaciones, y se muestran los números).
 */

const ROW = 92; // alto de cada fila (px)
const STEP = 0.85; // segundos entre una barra y la siguiente
const FIRST = 1.4;

function useClock() {
  const [t, setT] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const i = setInterval(() => setT((Date.now() - start) / 1000), 100);
    return () => clearInterval(i);
  }, []);
  return t;
}

function useViewportHeight() {
  const [h, setH] = useState(900);
  useEffect(() => {
    const on = () => setH(window.innerHeight);
    on();
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return h;
}

const barColor = (pct: number) => (pct >= 90 ? 'bg-party' : pct >= 60 ? 'bg-[#CDF564]' : pct >= 30 ? 'bg-[#F59B23]' : 'bg-[#E22134]');

export function ProgressScreen({ rows, tie }: { rows: ProgressRow[]; tie: boolean }) {
  const t = useClock();
  const vh = useViewportHeight();
  const n = rows.length;
  const at = (k: number) => FIRST + k * STEP; // k = posición de menor a mayor
  const allIn = at(n - 1) + 1.4;
  const tieAt = allIn + 0.6;
  const winAt = tie ? tieAt + 3.2 : allIn + 0.8;
  const winners = rows.filter((r) => r.winner);
  const top = rows[n - 1]?.completion ?? 0;

  // Cámara: sigue a la última barra que apareció (parte abajo y sube)
  const header = 190;
  const viewport = vh - header;
  const content = n * ROW;
  const current = Math.max(0, Math.min(n - 1, Math.floor((t - FIRST) / STEP)));
  const focusTop = (n - 1 - current) * ROW; // de arriba hacia abajo: el más alto queda arriba
  const maxShift = Math.max(0, content - viewport);
  const shift = t >= allIn ? 0 : Math.max(0, Math.min(maxShift, focusTop - viewport * 0.55));

  return (
    <div className="relative h-dvh overflow-hidden bg-gradient-to-b from-[#0B1E14] via-black to-black text-white">
      <header className="relative z-10 flex flex-col items-center justify-center pt-8 text-center" style={{ height: header }}>
        <h1 className="anim-pop text-6xl font-black tracking-tight">📊 ¿Quién usó más la app?</h1>
        <p className="anim-rise mt-2 text-2xl font-bold text-white/60" style={{ animationDelay: '0.4s' }}>
          Votar, apostar y completar sus datos · de menos a más
        </p>
      </header>

      <div className="relative mx-auto max-w-6xl overflow-hidden px-10" style={{ height: viewport }}>
        <div style={{ transform: `translateY(${-shift}px)`, transition: 'transform 0.9s cubic-bezier(0.3, 1, 0.4, 1)' }}>
          {[...rows].reverse().map((r, i) => {
            const k = n - 1 - i;
            const shown = t >= at(k);
            const filled = t >= at(k) + 1.1;
            const showChips = r.tied && t >= tieAt;
            const isWin = r.winner && t >= winAt;
            return (
              <div key={r.member.id} className="flex items-center gap-4" style={{ height: ROW }}>
                <span className="w-12 text-right text-2xl font-black text-white/40">{shown ? `#${n - k}` : ''}</span>
                <div className={cn('flex w-72 shrink-0 items-center gap-3 transition-opacity duration-500', shown ? 'opacity-100' : 'opacity-0')}>
                  <Avatar emoji={r.member.emoji} color={r.member.color} photo={r.member.photoUrl} size={60} className={cn(isWin && 'anim-glow')} />
                  <span className={cn('truncate text-2xl font-bold', isWin && 'text-[#1ED760]')}>
                    {isWin ? '👑 ' : ''}
                    {r.member.name}
                  </span>
                </div>
                <div className="relative h-12 flex-1 overflow-hidden rounded-full bg-white/[0.07]">
                  {shown && (
                    <div
                      className={cn('anim-grow h-full rounded-full', barColor(r.completion), isWin && 'anim-glow')}
                      style={{ '--w': `${Math.max(2, r.completion)}%` } as CSSProperties}
                    />
                  )}
                </div>
                <span className={cn('w-24 shrink-0 text-left text-3xl font-black tabular-nums transition-opacity', filled ? 'opacity-100' : 'opacity-0', r.completion === 100 && 'text-[#1ED760]')}>
                  {r.completion}%
                </span>
                <span className={cn('w-56 shrink-0 text-left text-xl font-bold transition-opacity duration-500', showChips ? 'opacity-100' : 'opacity-0')}>
                  {showChips && (
                    <span className={cn('anim-pop inline-flex gap-2 rounded-full px-3 py-1', r.winner ? 'bg-party text-black' : 'bg-white/10')}>
                      💬 {r.comments} · 🏷️ {r.nominations}
                    </span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Empate en el primer lugar: se explica el desempate */}
      {tie && t >= tieAt && t < winAt && (
        <div className="anim-pop absolute inset-x-0 bottom-10 z-20 mx-auto w-fit rounded-[24px] bg-black/80 px-8 py-4 text-center shadow-2xl">
          <p className="text-4xl font-black text-amber-300">🤝 ¡Empate en {top}%!</p>
          <p className="mt-1 text-2xl font-bold text-white/80">Desempatan los comentarios 💬 y nominaciones 🏷️ que hicieron</p>
        </div>
      )}

      {/* El ganador (o ganadores) */}
      {t >= winAt && winners.length > 0 && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-6 bg-black/75 text-center backdrop-blur-sm">
          <Confetti />
          <p className="anim-pop text-4xl font-black uppercase tracking-[0.2em] text-[#CDF564]">🏆 {winners.length > 1 ? 'Los que más usaron la app' : 'Quien más usó la app'}</p>
          <div className="flex items-end justify-center gap-12">
            {winners.map((w, i) => (
              <div key={w.member.id} className="anim-pop flex flex-col items-center gap-3" style={{ animationDelay: `${0.4 + i * 0.3}s` }}>
                <span className="fw-ach-crown text-8xl" style={{ ['--d' as string]: `${0.4 + i * 0.3}s` }}>
                  👑
                </span>
                <Avatar emoji={w.member.emoji} color={w.member.color} photo={w.member.photoUrl} size={winners.length > 1 ? 170 : 230} className="anim-glow" />
                <p className="fw-gold text-6xl font-black">{w.member.name}</p>
                <p className="text-3xl font-black text-[#1ED760]">{w.completion}% completado</p>
                {tie && (
                  <p className="rounded-full bg-white/10 px-5 py-1.5 text-2xl font-bold">
                    💬 {w.comments} comentarios · 🏷️ {w.nominations} nominaciones
                  </p>
                )}
              </div>
            ))}
          </div>
          {tie && winners.length > 1 && <p className="text-2xl font-bold text-white/70">¡Empataron hasta en comentarios y nominaciones!</p>}
        </div>
      )}
    </div>
  );
}
