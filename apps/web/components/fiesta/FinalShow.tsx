'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { POINTS, type FinalRow } from '@fw/shared';
import { Avatar } from '../Avatar';
import { FINAL_SHOW_SECONDS, FINAL_TIMES } from '@/lib/finalShow';
import { cn } from '../ui';

/** Segundos desde que se montó (a 60 fps, para que la carrera se vea suave). */
function useClock() {
  const [t, setT] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      setT((now - start) / 1000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return t;
}

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

/** Mezcla dos colores hex. */
function mix(a: string, b: string, p: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(lerp(v, pb[i]!, p))).join(',')})`;
}

// ── Tiempos (lib/finalShow.ts, compartidos con el servidor) ──
const RACE_START = FINAL_TIMES.raceStart;
const RACE_END = FINAL_TIMES.raceEnd;
const RACE_TOTAL = FINAL_TIMES.race;
const OSCARS_TOTAL = FINAL_TIMES.oscars;

// ───────────────────────── 1) Carrera al espacio ─────────────────────────

function Race({ rows, t }: { rows: FinalRow[]; t: number }) {
  // Finalistas: los 3 con más puntos. El resto se va deteniendo, de menos a más puntos.
  const sorted = useMemo(() => [...rows].sort((a, b) => b.total - a.total), [rows]);
  const finalists = new Set(sorted.slice(0, 3).map((r) => r.id));
  const others = sorted.filter((r) => !finalists.has(r.id)).reverse(); // de menos a más
  // Mismo puntaje = se detienen juntos
  const groups = [...new Set(others.map((r) => r.total))];
  const stopAt = new Map<number, number>();
  const span = RACE_END - 2 - (RACE_START + 2);
  others.forEach((r) => {
    const gi = groups.indexOf(r.total);
    stopAt.set(r.id, RACE_START + 2 + (groups.length > 1 ? (gi / (groups.length - 1)) * span : span / 2));
  });

  const p = clamp((t - RACE_START) / (RACE_END - RACE_START)); // altura común (0 = suelo, 1 = espacio)
  const altitude = (id: number) => {
    const stop = stopAt.get(id);
    const tt = stop !== undefined ? Math.min(t, stop) : t;
    return clamp((tt - RACE_START) / (RACE_END - RACE_START));
  };
  const alive = rows.filter((r) => finalists.has(r.id) || t < (stopAt.get(r.id) ?? Infinity)).length;

  // Fondo: cielo → atardecer → espacio
  const top = p < 0.5 ? mix('#3B8BEB', '#5B1A8C', p * 2) : mix('#5B1A8C', '#05010F', (p - 0.5) * 2);
  const bottom = p < 0.5 ? mix('#9ED3FF', '#F037A5', p * 2) : mix('#F037A5', '#0B0420', (p - 0.5) * 2);
  const size = rows.length > 12 ? 54 : 68;
  const ordered = useMemo(() => [...rows].sort((a, b) => a.id - b.id), [rows]); // orden fijo de columnas

  return (
    <div className="relative h-dvh overflow-hidden" style={{ background: `linear-gradient(to top, ${bottom}, ${top})` }}>
      {/* Estrellas que caen (sensación de subir) */}
      <div className="fw-starfield absolute inset-0" style={{ opacity: clamp((p - 0.25) * 1.6) }} />
      {/* Nubes al principio */}
      {p < 0.45 && t > RACE_START && (
        <div className="pointer-events-none absolute inset-0" style={{ opacity: 1 - p * 2.2 }}>
          {[12, 38, 66, 84].map((x, i) => (
            <span
              key={x}
              className="fw-cloud absolute h-24 w-72 rounded-full bg-white/70 blur-xl"
              style={{ left: `${x - 12}%`, animationDelay: `${i * 0.6}s` }}
            />
          ))}
        </div>
      )}

      <div className="absolute inset-x-0 top-6 z-10 text-center">
        <p className="text-5xl font-black drop-shadow-lg">{t < RACE_START ? '¿Quién llegará más alto?' : alive > 3 ? '¡Rumbo al espacio!' : '¡Quedan 3!'}</p>
        <p className="mt-2 text-2xl font-bold text-white/80">{t < RACE_START ? 'Cada uno sube según sus puntos' : `Siguen subiendo: ${alive}`}</p>
      </div>

      <div className="absolute inset-x-6 bottom-0 top-32 flex justify-around">
        {ordered.map((r) => {
          const stopped = !finalists.has(r.id) && t >= (stopAt.get(r.id) ?? Infinity);
          const h = altitude(r.id);
          return (
            <div key={r.id} className="relative h-full" style={{ width: size + 20 }}>
              <div className="absolute left-1/2 flex -translate-x-1/2 flex-col items-center" style={{ bottom: `${4 + h * 78}%` }}>
                {!stopped && t > RACE_START && <span className="mb-1 h-6 w-1 rounded-full bg-gradient-to-t from-transparent to-[#CDF564] opacity-80" />}
                <Avatar emoji={r.emoji} color={r.color} photo={r.photoUrl} size={size} className={cn(!stopped && finalists.has(r.id) && h > 0.9 && 'anim-glow', stopped && 'opacity-80')} />
                <span className="mt-1 max-w-[90px] truncate rounded-md bg-black/60 px-1.5 text-sm font-bold">{r.name.split(' ')[0]}</span>
                {stopped && <span className="anim-pop mt-1 rounded-md bg-[#1ED760] px-1.5 text-sm font-black text-black">{r.total} pts</span>}
                {/* Estela de fuego mientras sube */}
                {!stopped && t > RACE_START && h < 1 && <span className="mt-1 h-10 w-3 rounded-full bg-gradient-to-b from-[#FF6437] via-[#F5B531] to-transparent blur-[2px]" />}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ───────────────────────── 2) Estilo Oscars ─────────────────────────

export function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 70 }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 3,
        color: ['#F5C542', '#1ED760', '#F037A5', '#CDF564', '#FF6437', '#7B2FD0'][i % 6],
        duration: 2.6 + Math.random() * 2,
      })),
    [],
  );
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {pieces.map((c, i) => (
        <span key={i} className="fw-confetti" style={{ left: `${c.left}%`, background: c.color, animationDelay: `${c.delay}s`, animationDuration: `${c.duration}s` }} />
      ))}
    </div>
  );
}

function Oscars({ rows, t }: { rows: FinalRow[]; t: number }) {
  const sorted = [...rows].sort((a, b) => b.total - a.total);
  const top = sorted.slice(0, 3);
  const best = top[0]?.total ?? 0;
  const winnerIds = new Set(rows.filter((r) => r.total === best && best > 0).map((r) => r.id));
  // Orden de presentación fijo por id (no delata quién va primero)
  const nominees = [...top].sort((a, b) => a.id - b.id);
  const appearAt = [2.6, 4.4, 6.2];
  const envelopeAt = 8.4;
  const revealAt = 12;
  const revealed = t >= revealAt;

  return (
    <div className="relative flex h-dvh flex-col items-center justify-center gap-10 overflow-hidden bg-gradient-to-b from-[#120618] via-black to-[#1a0f02] p-10 text-center">
      {/* Focos */}
      <div className="fw-spot pointer-events-none absolute -top-20 left-1/4 h-[120vh] w-72 -rotate-12 bg-gradient-to-b from-[#F5C542]/30 to-transparent blur-2xl" />
      <div className="fw-spot pointer-events-none absolute -top-20 right-1/4 h-[120vh] w-72 rotate-12 bg-gradient-to-b from-[#F5C542]/30 to-transparent blur-2xl" style={{ animationDelay: '1.2s' }} />

      <div className="anim-rise z-10">
        <p className="text-3xl font-bold text-white/70">Y los nominados a…</p>
        <h1 className="fw-gold mt-2 text-7xl font-black tracking-tight">GRAN GANADOR DE LA NOCHE</h1>
      </div>

      <div className="z-10 flex items-end justify-center gap-10">
        {nominees.map((r, i) => {
          if (t < appearAt[i]!) return <div key={r.id} style={{ width: 260 }} />;
          const isWinner = winnerIds.has(r.id);
          return (
            <div
              key={r.id}
              className={cn(
                'anim-pop flex flex-col items-center gap-4 rounded-[28px] border-2 p-6 transition-all duration-700',
                revealed && isWinner && 'scale-110 border-[#F5C542] bg-[#F5C542]/15 shadow-[0_0_80px_rgba(245,197,66,0.6)]',
                revealed && !isWinner && 'scale-90 border-white/10 opacity-40 grayscale',
                !revealed && 'border-[#F5C542]/40 bg-white/[0.04]',
              )}
              style={{ width: 260 }}
            >
              <Avatar emoji={r.emoji} color={r.color} photo={r.photoUrl} size={170} className={cn(revealed && isWinner && 'anim-glow')} />
              <p className="text-3xl font-black">{r.name}</p>
              {revealed && isWinner && <p className="fw-gold text-2xl font-black">¡GANADOR!</p>}
            </div>
          );
        })}
      </div>

      <div className="z-10 h-28">
        {t >= envelopeAt && !revealed && (
          <div className="flex flex-col items-center gap-3">
            <span className="fw-envelope text-7xl">✉️</span>
            <p className="text-4xl font-black">Y el ganador es…</p>
          </div>
        )}
        {revealed && (
          <p className="anim-pop fw-gold text-6xl font-black">
            {[...winnerIds].length > 1 ? '¡Empate en la cima!' : rows.find((r) => winnerIds.has(r.id))?.name}
          </p>
        )}
      </div>
      {revealed && <Confetti />}
    </div>
  );
}

// ───────────────────────── Menciones honoríficas ─────────────────────────

/** Ícono de premio (medalla con cinta). */
function AwardIcon({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d="M8 2h3l1.2 5H9.4L8 2Zm8 0h-3l-1.2 5h2.8L16 2Z" fill="#F037A5" />
      <circle cx="12" cy="14.5" r="6.5" fill="#F5C542" />
      <circle cx="12" cy="14.5" r="4.3" fill="none" stroke="#7A5A10" strokeWidth="1.2" />
      <path d="m12 11.8.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2-1.45-1.4 2-.3.9-1.8Z" fill="#7A5A10" />
    </svg>
  );
}

const MENTIONS: { key: keyof FinalRow; title: string; unit: string }[] = [
  { key: 'betsWon', title: 'Rey de las apuestas', unit: 'apuestas ganadas' },
  { key: 'votesReceived', title: 'La persona más votada', unit: 'votos recibidos' },
  { key: 'surprises', title: 'Mente brillante', unit: 'sorpresas acertadas' },
  { key: 'nominationsWon', title: 'Ojo de águila', unit: 'nominaciones ganadoras' },
];

function HonorableMentions({ rows, from, t }: { rows: FinalRow[]; from: number; t: number }) {
  if (t < from) return null;
  const list = MENTIONS.flatMap((m) => {
    const max = Math.max(0, ...rows.map((r) => Number(r[m.key])));
    if (max <= 0) return [];
    return [{ ...m, max, people: rows.filter((r) => Number(r[m.key]) === max) }];
  });
  if (!list.length) return null;
  return (
    <div className="z-10 w-full max-w-6xl">
      <p className="mb-3 text-sm font-extrabold uppercase tracking-[0.3em] text-white/50">Menciones honoríficas</p>
      <div className="flex flex-wrap justify-center gap-3">
        {list.map((m, i) => (
          <div key={m.key} className="anim-rise flex items-center gap-3 rounded-[16px] border border-[#F5C542]/30 bg-white/[0.05] px-4 py-2.5 text-left" style={{ animationDelay: `${i * 0.35}s` }}>
            <AwardIcon />
            <div>
              <p className="text-sm font-black text-[#F5C542]">{m.title}</p>
              <p className="flex items-center gap-1.5 text-base font-bold">
                {m.people.slice(0, 3).map((p) => (
                  <Avatar key={p.id} emoji={p.emoji} color={p.color} photo={p.photoUrl} size={24} />
                ))}
                <span className="truncate">{m.people.map((p) => p.name.split(' ')[0]).join(', ')}</span>
                <span className="text-xs font-semibold text-white/50">· {m.max} {m.unit}</span>
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ───────────────────────── 3) El ganador con sus puntos ─────────────────────────

function CountUp({ value, t, from = 0.8, dur = 2.2 }: { value: number; t: number; from?: number; dur?: number }) {
  const p = clamp((t - from) / dur);
  return <>{Math.round(value * (1 - Math.pow(1 - p, 3)))}</>;
}

function Winner({ rows, t }: { rows: FinalRow[]; t: number }) {
  const best = Math.max(0, ...rows.map((r) => r.total));
  const winners = rows.filter((r) => r.total === best);
  const w = winners[0];
  if (!w) return null;
  const chips: [string, number][] = [
    [`Categorías ganadas (×${POINTS.win})`, w.wins * POINTS.win],
    [`Apuestas acertadas (×${POINTS.bet})`, w.betsWon * POINTS.bet],
    ['Juegos', w.games],
    [`Sorpresas (×${POINTS.surprise})`, w.surprises * POINTS.surprise],
    [`Nominaciones ganadoras (×${POINTS.nominationWon})`, w.nominationsWon * POINTS.nominationWon],
    [`Votos al ganador (×${POINTS.voteWithWinner})`, w.votesWithWinner * POINTS.voteWithWinner],
    [`Trofeos (×${POINTS.trophy})`, w.trophies * POINTS.trophy],
  ];
  return (
    <div className="relative flex h-dvh flex-col items-center justify-center gap-6 overflow-hidden bg-gradient-to-b from-[#1a0f02] via-black to-black p-10 text-center">
      <Confetti />
      <p className="fw-gold anim-rise z-10 text-4xl font-black tracking-widest">GRAN GANADOR DE LA NOCHE</p>
      <div className="anim-pop z-10 flex items-center gap-8">
        {winners.map((x) => (
          <div key={x.id} className="flex flex-col items-center gap-4">
            <Avatar emoji={x.emoji} color={x.color} photo={x.photoUrl} size={winners.length > 1 ? 170 : 220} className="anim-glow" />
            <p className="text-6xl font-black">{x.name}</p>
          </div>
        ))}
      </div>
      <p className="z-10 text-8xl font-black tabular-nums text-[#1ED760]">
        <CountUp value={best} t={t} />
        <span className="ml-3 text-4xl text-white/70">puntos</span>
      </p>
      {winners.length === 1 && (
        <div className="z-10 flex max-w-6xl flex-wrap justify-center gap-3">
          {chips
            .filter(([, v]) => v > 0)
            .map(([label, v], i) => (
              <span key={label} className="anim-rise rounded-[14px] border-2 border-[#F5C542]/50 bg-black/60 px-4 py-2 text-xl font-bold" style={{ animationDelay: `${3 + i * 0.3}s` }}>
                {label}: <b className="text-[#F5C542]">{v}</b>
              </span>
            ))}
        </div>
      )}
      <HonorableMentions rows={rows} t={t} from={4.5} />
    </div>
  );
}

/**
 * Show final: carrera al espacio → estilo Oscars con los 3 finalistas → el ganador con sus puntos →
 * y recién ahí la tabla completa (lo que se pasa en `table`).
 */
export function FinalShow({ rows, table }: { rows: FinalRow[]; table: ReactNode }) {
  const t = useClock();
  if (rows.length === 0) return <>{table}</>;
  if (t < RACE_TOTAL) return <Race rows={rows} t={t} />;
  if (t < RACE_TOTAL + OSCARS_TOTAL) return <Oscars key="oscars" rows={rows} t={t - RACE_TOTAL} />;
  if (t < FINAL_SHOW_SECONDS) return <Winner key="winner" rows={rows} t={t - RACE_TOTAL - OSCARS_TOTAL} />;
  return <>{table}</>;
}
