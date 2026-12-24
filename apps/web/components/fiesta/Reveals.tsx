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

export type RevealStyle = 'bars' | 'columns' | 'countdown' | 'bubbles' | 'spotlight' | 'podium' | 'suspense' | 'counter' | 'numberline' | 'cards';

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
    case 'counter':
      return COUNTER_START + COUNTER_RUN + 1.4;
    case 'numberline':
      return 1 + Math.min(n, 10) * 0.75 + 1.6;
    case 'cards':
      return 1 + Math.min(n, 12) * 0.6 + 1.6;
  }
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Las animaciones que tienen sentido con estos datos. `numeric`: respuestas con número (Mis números). */
function validStyles(items: RevealItem[], numeric: boolean): RevealStyle[] {
  const n = items.length;
  const tie = items.filter((r) => r.rank === 1).length > 1;
  if (numeric) {
    // Con números hay más opciones propias y nunca las barras
    if (n <= 1) return ['counter', 'cards'];
    const out: RevealStyle[] = ['counter', 'numberline', 'cards', 'columns', 'bubbles'];
    if (!tie) out.push('countdown', 'spotlight');
    if (!tie && n >= 3) out.push('podium');
    return out;
  }
  if (n <= 1) return ['bubbles', 'countdown'];
  if (tie) return ['bars', 'columns', 'bubbles'];
  if (n === 2) return ['bars', 'columns', 'bubbles', 'spotlight'];
  const out: RevealStyle[] = ['bars', 'columns', 'countdown', 'bubbles', 'spotlight', 'podium'];
  const [a, , c] = items.map((r) => r.value);
  if (a !== undefined && c !== undefined && c > 0 && a - c <= Math.max(1, a * 0.3)) out.push('suspense'); // reñido
  return out;
}

// Las últimas que se usaron en esta tele (para no repetir seguido; sobrevive a recargar la página)
const RECENT_KEY = 'fw_recent_reveals';
function readRecent(): RevealStyle[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function pushRecent(style: RevealStyle) {
  try {
    const list = readRecent();
    if (list[list.length - 1] === style) return;
    localStorage.setItem(RECENT_KEY, JSON.stringify([...list, style].slice(-4)));
  } catch {
    /* sin almacenamiento: da igual */
  }
}

/** Elige la animación una vez por pantalla, evitando las últimas que se vieron. */
export function useRevealStyle(items: RevealItem[], seed: string, numeric = false): RevealStyle {
  const [style] = useState<RevealStyle>(() => {
    const valid = validStyles(items, numeric);
    const recent = readRecent();
    const fresh = valid.filter((s) => !recent.includes(s));
    const pool = fresh.length ? fresh : valid;
    return pool[hash(seed) % pool.length]!;
  });
  useEffect(() => pushRecent(style), [style]);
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
      {style === 'counter' && <Counter items={items.slice(0, 10)} t={t} />}
      {style === 'numberline' && <NumberLine items={items.slice(0, 10)} t={t} />}
      {style === 'cards' && <Cards items={items.slice(0, 12)} t={t} />}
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
            <div className="anim-pop mb-2 flex flex-col items-center gap-1" style={delay(0.2 + i * 0.1)}>
              {showWinner && winner && <span className="fw-ach-crown text-5xl">👑</span>}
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

// ───────────── Contador: todos los números suben juntos; el más chico se detiene primero ─────────────

const COUNTER_START = 1;
const COUNTER_RUN = 6.5;

function Counter({ items, t }: { items: RevealItem[]; t: number }) {
  const order = [...items].sort((a, b) => hash(`c${a.key}`) - hash(`c${b.key}`));
  const max = Math.max(...items.map((r) => r.value), 0);
  const p = clamp01((t - COUNTER_START) / COUNTER_RUN);
  const current = max * (1 - Math.pow(1 - p, 2.2)); // número común que va subiendo (frena al final)
  const done = p >= 1;
  const running = order.filter((r) => r.value > current).length;
  const cols = items.length > 6 ? 5 : items.length > 3 ? 3 : items.length;
  const decimals = items.some((r) => !Number.isInteger(r.value));
  return (
    <div className="flex w-full flex-col items-center gap-6">
      <p className="text-3xl font-black text-white/70">{done ? '🎉' : running > 1 ? `🔢 Siguen contando: ${running}` : '😮 ¡Queda uno!'}</p>
      <div className="grid w-full max-w-6xl gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {order.map((r, i) => {
          const stopped = r.value <= current || done;
          const shown = Math.min(r.value, current);
          const winner = r.rank === 1 && done;
          return (
            <div
              key={r.key}
              className={cn(
                'anim-pop flex flex-col items-center gap-2 rounded-[22px] p-4 transition-all duration-500',
                winner ? 'scale-110 bg-party text-black shadow-[0_0_60px_rgba(30,215,96,0.5)]' : stopped ? 'bg-white/[0.05] opacity-70' : 'bg-white/10',
              )}
              style={delay(0.1 + i * 0.06)}
            >
              {r.render(72, winner ? 'anim-glow' : '')}
              <p className="max-w-full truncate text-xl font-bold">{r.label}</p>
              <p className={cn('text-5xl font-black tabular-nums', !stopped && 'text-[#CDF564]')}>
                {decimals ? shown.toFixed(1) : Math.round(shown).toLocaleString('es-CL')}
              </p>
              {stopped && <p className="anim-pop text-sm font-bold opacity-70">{r.display}</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ───────────── Recta numérica: cada uno cae en su lugar, del más bajo al más alto ─────────────

function NumberLine({ items, t }: { items: RevealItem[]; t: number }) {
  const asc = [...items].sort((a, b) => a.value - b.value);
  const min = Math.min(...items.map((r) => r.value));
  const max = Math.max(...items.map((r) => r.value));
  const range = max - min || 1;
  // Si quedan muy cerca, se apilan hacia arriba
  const placed: { r: RevealItem; x: number; level: number; at: number }[] = [];
  asc.forEach((r, i) => {
    const x = 6 + ((r.value - min) / range) * 88;
    let level = 0;
    while (placed.some((q) => q.level === level && Math.abs(q.x - x) < 9)) level++;
    placed.push({ r, x, level, at: 1 + i * 0.75 });
  });
  const allIn = 1 + asc.length * 0.75;
  return (
    <div className="relative h-[56vh] w-full max-w-7xl">
      <div className="absolute inset-x-[4%] bottom-[16%] h-2 rounded-full bg-gradient-to-r from-white/20 via-[#1ED760]/60 to-[#1ED760]" />
      <span className="absolute bottom-[6%] left-[4%] text-2xl font-black text-white/50">{asc[0]?.display}</span>
      <span className="absolute bottom-[6%] right-[4%] text-2xl font-black text-[#1ED760]">{asc[asc.length - 1]?.display}</span>
      {placed.map(({ r, x, level, at }) => {
        if (t < at) return null;
        const winner = r.rank === 1 && t > allIn + 0.4;
        return (
          <div key={r.key} className="absolute flex -translate-x-1/2 flex-col items-center" style={{ left: `${x}%`, bottom: `calc(16% + 14px + ${level * 150}px)` }}>
            <div className="fw-drop-in flex flex-col items-center">
              {winner && <span className="fw-ach-crown text-5xl">👑</span>}
              {r.render(winner ? 104 : 76, winner ? 'anim-glow' : '')}
              <span className={cn('mt-1 whitespace-nowrap rounded-lg px-2 text-lg font-black', winner ? 'bg-party text-black' : 'bg-black/60')}>
                {r.label.split(' ')[0]} · {r.display}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ───────────── Cartas: todas boca abajo, se dan vuelta al azar ─────────────

function Cards({ items, t }: { items: RevealItem[]; t: number }) {
  const order = [...items].sort((a, b) => hash(`k${a.key}`) - hash(`k${b.key}`));
  const flipOrder = [...order].sort((a, b) => hash(`f${a.key}`) - hash(`f${b.key}`)).map((r) => r.key);
  const allIn = 1 + order.length * 0.6;
  const cols = order.length > 8 ? 6 : order.length > 4 ? 4 : order.length;
  return (
    <div className="grid w-full max-w-6xl gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, perspective: 1200 }}>
      {order.map((r) => {
        const at = 1 + flipOrder.indexOf(r.key) * 0.6;
        const open = t >= at;
        const winner = r.rank === 1 && t > allIn + 0.3;
        return (
          <div key={r.key} className="relative h-56" style={{ transformStyle: 'preserve-3d', transition: 'transform 0.7s cubic-bezier(0.3, 1.3, 0.5, 1)', transform: open ? 'rotateY(180deg)' : 'rotateY(0)' }}>
            <div className="absolute inset-0 flex items-center justify-center rounded-[20px] border-2 border-white/20 bg-gradient-to-br from-[#4100F5] to-[#F037A5] text-7xl" style={{ backfaceVisibility: 'hidden' }}>
              ❓
            </div>
            <div
              className={cn('absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-[20px] p-3 transition-all duration-500', winner ? 'scale-110 bg-party text-black shadow-[0_0_60px_rgba(30,215,96,0.6)]' : 'bg-white/[0.09]')}
              style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
            >
              {r.render(64, winner ? 'anim-glow' : '')}
              <span className="max-w-full truncate text-lg font-bold">{r.label}</span>
              <span className="text-3xl font-black tabular-nums">{r.display}</span>
              {winner && <span className="text-xl">👑</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
