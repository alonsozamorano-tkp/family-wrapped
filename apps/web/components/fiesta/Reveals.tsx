'use client';

import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { medal } from '@/lib/format';
import { cn } from '../ui';

/**
 * Animaciones para revelar resultados (premios y preguntas de números / opciones).
 * Hay varias y se van turnando para que no se repita siempre la misma (sobre todo las barras).
 */

export interface RevealItem {
  key: string | number;
  label: string;
  value: number;
  display: string;
  rank: number;
  /** Foto / avatar del candidato al tamaño pedido */
  render: (size: number, className?: string) => ReactNode;
}

export type RevealStyle = 'bars' | 'columns' | 'countdown' | 'bubbles' | 'spotlight' | 'podium' | 'suspense';

const delay = (s: number): CSSProperties => ({ animationDelay: `${s}s` });

/** Cuánto dura cada animación (después aparece el panel de ganadores / apuestas). */
export function revealDuration(style: RevealStyle, n: number): number {
  switch (style) {
    case 'bars':
      return 5.8;
    case 'columns':
      return 5.6;
    case 'countdown':
      return countdownTimes(Math.min(n, 8)).winner + 1.5;
    case 'bubbles':
      return 1 + Math.min(n, 9) * 0.5 + 1.8;
    case 'spotlight':
      return SPOT_STOP + 1.6;
    case 'podium':
      return 7.5;
    case 'suspense':
      return 11;
  }
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Las animaciones que tienen sentido con estos datos. */
function validStyles(items: RevealItem[]): RevealStyle[] {
  const n = items.length;
  const tie = items.filter((r) => r.rank === 1).length > 1;
  if (n <= 1) return ['bubbles', 'countdown'];
  if (tie) return ['bars', 'columns', 'bubbles'];
  if (n === 2) return ['bars', 'columns', 'bubbles', 'spotlight'];
  const out: RevealStyle[] = ['bars', 'columns', 'countdown', 'bubbles', 'spotlight', 'podium'];
  const [a, , c] = items.map((r) => r.value);
  if (a !== undefined && c !== undefined && c > 0 && a - c <= Math.max(1, a * 0.3)) out.push('suspense'); // reñido
  return out;
}

// Las últimas que se usaron en esta tele (para no repetir seguido)
const recent: RevealStyle[] = [];

/** Elige la animación una vez por pantalla, evitando las 3 últimas que se vieron. */
export function useRevealStyle(items: RevealItem[], seed: string): RevealStyle {
  const [style] = useState<RevealStyle>(() => {
    const valid = validStyles(items);
    const fresh = valid.filter((s) => !recent.includes(s));
    const pool = fresh.length ? fresh : valid;
    return pool[hash(seed) % pool.length]!;
  });
  useEffect(() => {
    if (recent[recent.length - 1] !== style) {
      recent.push(style);
      if (recent.length > 3) recent.shift();
    }
  }, [style]);
  return style;
}

export function RevealView({ style, items, t }: { style: RevealStyle; items: RevealItem[]; t: number }) {
  const tie = items.filter((r) => r.rank === 1).length > 1;
  return (
    <>
      {style === 'bars' && <Bars items={items.slice(0, 8)} t={t} />}
      {style === 'columns' && <Columns items={items.slice(0, 8)} t={t} />}
      {style === 'countdown' && <Countdown items={items} t={t} />}
      {style === 'bubbles' && <Bubbles items={items.slice(0, 9)} t={t} />}
      {style === 'spotlight' && <Spotlight items={items.slice(0, 7)} t={t} />}
      {style === 'podium' && <Podium items={items} />}
      {style === 'suspense' && <Suspense items={items} t={t} />}
      {tie && t > revealDuration(style, items.length) - 1.2 && <p className="anim-pop pt-6 text-7xl font-black text-amber-300">🤝 ¡EMPATE!</p>}
    </>
  );
}

// ───────────── Barras horizontales ─────────────

function Bars({ items, t }: { items: RevealItem[]; t: number }) {
  const max = Math.max(...items.map((r) => r.value), 0.0001);
  const showWinner = t > 4.4;
  return (
    <div className="w-full max-w-6xl space-y-4">
      {items.map((r, i) => {
        const winner = r.rank === 1;
        return (
          <div key={r.key} className="anim-rise flex items-center gap-4" style={delay(i * 0.08)}>
            <div className={cn('flex w-72 shrink-0 items-center gap-3 text-left', showWinner && winner && 'anim-pop')}>
              {r.render(56)}
              <span className={cn('truncate text-2xl font-bold', showWinner && winner && 'text-[#1ED760]')}>
                {showWinner && winner ? '👑 ' : ''}
                {r.label}
              </span>
            </div>
            <div className="h-12 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className={cn('anim-grow h-full rounded-full', winner ? 'bg-party' : 'bg-white/35', showWinner && winner && 'anim-glow')}
                style={{ '--w': `${Math.max(2, (r.value / max) * 100)}%`, animationDelay: `${0.3 + i * 0.08}s` } as CSSProperties}
              />
            </div>
            <span className={cn('w-44 shrink-0 text-left text-xl font-bold transition-opacity', t > 4 ? 'opacity-100' : 'opacity-0')}>{r.display}</span>
          </div>
        );
      })}
    </div>
  );
}

// ───────────── Columnas que suben (en orden mezclado, para no delatar) ─────────────

function Columns({ items, t }: { items: RevealItem[]; t: number }) {
  const max = Math.max(...items.map((r) => r.value), 0.0001);
  const order = [...items].sort((a, b) => hash(String(a.key)) - hash(String(b.key)));
  const showWinner = t > 4.2;
  const size = items.length > 6 ? 72 : 96;
  return (
    <div className="flex h-[58vh] w-full max-w-7xl items-end justify-center gap-6">
      {order.map((r, i) => {
        const winner = r.rank === 1;
        return (
          <div key={r.key} className="flex h-full flex-1 flex-col items-center justify-end" style={{ maxWidth: 200 }}>
            <div className={cn('anim-pop mb-2 flex flex-col items-center gap-1', showWinner && winner && 'fw-ach-crown')} style={delay(0.2 + i * 0.1)}>
              {showWinner && winner && <span className="text-5xl">👑</span>}
              {r.render(size, showWinner && winner ? 'anim-glow' : '')}
            </div>
            <span className={cn('mb-2 text-2xl font-black tabular-nums transition-opacity', t > 3.6 ? 'opacity-100' : 'opacity-0', winner && showWinner && 'text-[#1ED760]')}>
              {r.display}
            </span>
            <div
              className={cn('fw-col-grow w-full rounded-t-[18px]', winner ? 'bg-party' : 'bg-white/25', showWinner && winner && 'anim-glow')}
              style={{ height: `${Math.max(4, (r.value / max) * 62)}%`, animationDelay: `${0.5 + i * 0.15}s` }}
            />
            <span className={cn('mt-3 line-clamp-2 text-xl font-bold leading-tight', showWinner && winner ? 'text-[#1ED760]' : 'text-white/80')}>{r.label}</span>
          </div>
        );
      })}
    </div>
  );
}

// ───────────── Cuenta regresiva: del último lugar al primero ─────────────

function countdownTimes(k: number) {
  // k = cuántos se muestran (incluye al ganador). Los demás salen cada 0.9 s; luego redoble y el ganador.
  return { at: (i: number) => 0.8 + i * 0.9, winner: 0.8 + (k - 1) * 0.9 + 2.2 };
}

function Countdown({ items, t }: { items: RevealItem[]; t: number }) {
  const shown = items.slice(0, 8);
  const winner = shown[0];
  const rest = shown.slice(1).reverse(); // del último lugar hacia el segundo
  const times = countdownTimes(shown.length);
  const revealed = t >= times.winner;
  return (
    <div className="flex w-full flex-col items-center gap-8">
      <div className="flex h-[36vh] flex-col items-center justify-center">
        {winner &&
          (revealed ? (
            <div className="anim-flip flex flex-col items-center gap-3">
              {winner.render(220, 'anim-glow')}
              <p className="text-5xl font-black text-[#1ED760]">👑 {winner.label}</p>
              <p className="text-2xl text-white/70">{winner.display}</p>
            </div>
          ) : (
            <div
              className={cn('flex h-56 w-56 items-center justify-center rounded-full border-4 border-dashed border-white/30 text-8xl font-black text-white/40', t > times.winner - 2.2 && 'anim-shake')}
            >
              {t > times.winner - 2.2 ? '🥁' : '?'}
            </div>
          ))}
      </div>
      <div className="flex flex-wrap items-end justify-center gap-4">
        {rest.map((r, i) => {
          const at = times.at(i);
          if (t < at) return <div key={r.key} className="w-40" />;
          return (
            <div key={r.key} className="anim-flip flex w-40 flex-col items-center gap-2 rounded-[20px] bg-white/[0.07] p-3">
              <span className="text-2xl font-black text-white/50">#{r.rank}</span>
              {r.render(80)}
              <span className="line-clamp-2 text-lg font-bold leading-tight">{r.label}</span>
              <span className="text-sm text-white/60">{r.display}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ───────────── Burbujas del tamaño de los votos ─────────────

function Bubbles({ items, t }: { items: RevealItem[]; t: number }) {
  const max = Math.max(...items.map((r) => r.value), 0.0001);
  const order = [...items].sort((a, b) => hash(`b${a.key}`) - hash(`b${b.key}`));
  const allIn = 1 + items.length * 0.5;
  const showWinner = t > allIn + 0.6;
  return (
    <div className="flex w-full max-w-7xl flex-wrap items-center justify-center gap-6">
      {order.map((r, i) => {
        const winner = r.rank === 1;
        const d = Math.round(140 + Math.sqrt(Math.max(0, r.value) / max) * 190);
        return (
          <div
            key={r.key}
            className={cn(
              'anim-pop relative flex flex-col items-center justify-center rounded-full text-center transition-all duration-700',
              winner && showWinner ? 'bg-party text-black shadow-[0_0_80px_rgba(30,215,96,0.55)]' : 'bg-white/10',
              showWinner && !winner && 'opacity-60',
            )}
            style={{ width: d, height: d, ...delay(1 + i * 0.5) }}
          >
            {showWinner && winner && <span className="fw-ach-crown absolute -top-12 text-6xl">👑</span>}
            {r.render(Math.round(d * 0.38))}
            <span className="mt-1 line-clamp-2 max-w-[80%] text-lg font-black leading-tight">{r.label}</span>
            <span className={cn('text-base font-bold', winner && showWinner ? 'text-black/70' : 'text-white/60')}>{r.display}</span>
          </div>
        );
      })}
    </div>
  );
}

// ───────────── Foco: una luz recorre a los candidatos y se detiene en el ganador ─────────────

const SPOT_STOP = 5.2;

function Spotlight({ items, t }: { items: RevealItem[]; t: number }) {
  const order = [...items].sort((a, b) => hash(`s${a.key}`) - hash(`s${b.key}`));
  const n = order.length;
  const target = Math.max(0, order.findIndex((r) => r.rank === 1));
  // Pasos que se van frenando y terminan justo en el ganador
  const steps = 14 + ((target - 14) % n + n) % n;
  const times: number[] = [];
  let at = 0.8;
  for (let k = 0; k <= steps; k++) {
    times.push(at);
    at += 0.12 + Math.pow(k / steps, 2.4) * 0.55;
  }
  const scale = (SPOT_STOP - 0.8) / (at - 0.8);
  let k = 0;
  while (k < times.length - 1 && 0.8 + (times[k + 1]! - 0.8) * scale <= t) k++;
  const lit = t < 0.8 ? -1 : k % n;
  const stopped = t >= SPOT_STOP;
  const size = n > 5 ? 120 : 150;
  return (
    <div className="flex w-full flex-col items-center gap-10">
      <p className="text-3xl font-black text-white/70">{stopped ? '🎉' : '🔦 ¿Dónde se detendrá la luz…?'}</p>
      <div className="flex flex-wrap items-end justify-center gap-8">
        {order.map((r, i) => {
          const on = i === lit;
          const winner = stopped && on;
          return (
            <div key={r.key} className="relative flex flex-col items-center gap-3" style={{ width: size + 40 }}>
              <span
                className={cn('pointer-events-none absolute -top-10 left-1/2 h-[calc(100%+60px)] w-[140%] -translate-x-1/2 rounded-full transition-opacity duration-150', on ? 'opacity-100' : 'opacity-0')}
                style={{ background: 'radial-gradient(ellipse at 50% 30%, rgba(255,240,180,0.35), transparent 65%)' }}
              />
              <div className={cn('relative transition-all duration-200', on ? 'scale-110 opacity-100' : 'opacity-35', winner && 'scale-125')}>
                {r.render(size, winner ? 'anim-glow' : '')}
              </div>
              <span className={cn('line-clamp-2 text-xl font-black leading-tight transition-opacity', on || stopped ? 'opacity-100' : 'opacity-40', winner && 'text-[#1ED760]')}>
                {winner ? '👑 ' : ''}
                {r.label}
              </span>
              <span className={cn('text-lg font-bold text-white/60 transition-opacity', stopped ? 'opacity-100' : 'opacity-0')}>{r.display}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ───────────── Podio ─────────────

function PodiumStep({ row, place, at }: { row: RevealItem | undefined; place: 1 | 2 | 3; at: number }) {
  if (!row) return <div className="w-72" />;
  const height = { 1: 'h-64', 2: 'h-48', 3: 'h-36' }[place];
  return (
    <div className="anim-rise flex w-72 flex-col items-center" style={delay(at)}>
      {row.render(place === 1 ? 200 : 150, place === 1 ? 'anim-glow' : '')}
      <p className={cn('mt-4 font-black leading-tight', place === 1 ? 'text-5xl' : 'text-3xl')}>{row.label}</p>
      <p className="mt-1 text-xl text-white/60">{row.display}</p>
      <div className={cn('mt-4 flex w-full items-start justify-center rounded-t-2xl pt-4 text-6xl', height, place === 1 ? 'bg-party' : 'bg-white/10')}>
        {medal(row.rank)}
      </div>
    </div>
  );
}

function Podium({ items }: { items: RevealItem[] }) {
  const [first, second, third] = items;
  return (
    <div className="flex items-end justify-center gap-6">
      <PodiumStep row={second} place={2} at={3} />
      <PodiumStep row={first} place={1} at={5.5} />
      <PodiumStep row={third} place={3} at={1} />
    </div>
  );
}

// ───────────── Reñido: 3°, 2° y redoble para el 1° ─────────────

function Suspense({ items, t }: { items: RevealItem[]; t: number }) {
  const [first, second, third] = items;
  const slots: { row: RevealItem | undefined; place: number; at: number }[] = [
    { row: second, place: 2, at: 4 },
    { row: first, place: 1, at: 9 },
    { row: third, place: 3, at: 1.5 },
  ];
  return (
    <div className="flex flex-col items-center gap-10">
      <p className={cn('text-4xl font-black', t < 9 ? 'text-white/80' : 'text-[#1ED760]')}>
        {t < 6.5 ? 'Esto estuvo reñido… 😬' : t < 9 ? '🥁 Y el ganador es…' : `🎉 ¡${first?.label}! 🎉`}
      </p>
      <div className="flex items-end justify-center gap-10">
        {slots.map(({ row, place, at }) => {
          const shown = t >= at;
          const size = place === 1 ? 220 : 160;
          return (
            <div key={place} className="flex w-80 flex-col items-center gap-4">
              {shown && row ? (
                <div className="anim-flip flex flex-col items-center gap-3">
                  {row.render(size, place === 1 ? 'anim-glow' : '')}
                  <p className={cn('font-black leading-tight', place === 1 ? 'text-5xl' : 'text-3xl')}>{row.label}</p>
                  <p className="text-xl text-white/60">{row.display}</p>
                </div>
              ) : (
                <div
                  className={cn('flex items-center justify-center rounded-3xl bg-white/10 text-8xl font-black text-white/40', place === 1 && t > 6.5 && 'anim-shake')}
                  style={{ width: size, height: size }}
                >
                  ?
                </div>
              )}
              <div className={cn('w-full rounded-t-2xl pt-3 text-6xl', place === 1 ? 'h-40 bg-party' : place === 2 ? 'h-28 bg-white/15' : 'h-20 bg-white/10')}>
                {medal(place)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
