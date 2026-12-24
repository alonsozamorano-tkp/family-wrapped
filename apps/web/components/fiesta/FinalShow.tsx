'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { POINTS, type FinalAward, type FinalRow, type FinalStep } from '@fw/shared';
import { Avatar } from '../Avatar';
import { FINAL_TIMES } from '@/lib/finalShow';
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
      <Fireworks />
      <Confetti />
      <Confetti />
      <p className="fw-gold anim-rise z-10 text-4xl font-black tracking-widest">GRAN GANADOR DE LA NOCHE</p>
      <div className="anim-pop z-10 flex items-center gap-8">
        {winners.map((x) => (
          <div key={x.id} className="relative flex flex-col items-center gap-4">
            <span className="fw-ach-crown absolute -top-24 z-10 text-8xl drop-shadow-[0_0_30px_rgba(245,197,66,0.8)]">👑</span>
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
      <p className="anim-rise z-10 mt-2 text-xl font-bold text-white/40" style={{ animationDelay: '6s' }}>
        Siguiente: los logros de la noche 🏅
      </p>
    </div>
  );
}

/** Fuegos artificiales: estallidos de colores en lugares al azar, en bucle. */
function Fireworks() {
  const bursts = useMemo(
    () =>
      Array.from({ length: 9 }, (_, i) => ({
        left: 8 + Math.random() * 84,
        top: 8 + Math.random() * 45,
        delay: i * 0.55 + Math.random() * 0.4,
        color: ['#F5C542', '#1ED760', '#F037A5', '#CDF564', '#FF6437', '#9CF0E1'][i % 6]!,
        size: 140 + Math.random() * 120,
      })),
    [],
  );
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {bursts.map((b, i) => (
        <span key={i} className="absolute" style={{ left: `${b.left}%`, top: `${b.top}%` }}>
          {Array.from({ length: 12 }, (_, k) => (
            <span
              key={k}
              className="fw-spark absolute block h-2 w-2 rounded-full"
              style={{
                background: b.color,
                boxShadow: `0 0 12px ${b.color}`,
                ['--a' as string]: `${k * 30}deg`,
                ['--d' as string]: `${b.size / 2}px`,
                animationDelay: `${b.delay}s`,
              }}
            />
          ))}
        </span>
      ))}
    </div>
  );
}

// ───────────────────────── 4) Los logros de la noche (2 filas de 4) ─────────────────────────

/** Animación del emoji según el logro. */
const ACH_ANIM: Record<string, string> = {
  total: 'fw-ach-crown',
  betsWon: 'fw-ach-dart',
  votesReceived: 'fw-ach-ballot',
  superLikes: 'fw-ach-star',
  poops: 'fw-ach-poop',
  nominationsWon: 'fw-ach-eagle',
  games: 'fw-ach-game',
  betsLost: 'fw-ach-sweat',
};
const ACH_COLOR: Record<string, string> = {
  total: '#F5C542',
  betsWon: '#1ED760',
  votesReceived: '#4100F5',
  superLikes: '#2D46B9',
  poops: '#7A4A1E',
  nominationsWon: '#FF6437',
  games: '#F037A5',
  betsLost: '#19A0E6',
};

export function FinalAchievements({ awards, rows }: { awards: FinalAward[]; rows: FinalRow[] }) {
  const byId = new Map(rows.map((r) => [r.id, r]));
  return (
    <div className="relative flex h-dvh flex-col items-center justify-center gap-8 overflow-hidden bg-gradient-to-b from-[#0d0a1f] via-black to-black p-8 text-center">
      <div className="fw-starfield pointer-events-none absolute inset-0 opacity-40" />
      <h1 className="anim-pop fw-gold z-10 text-6xl font-black tracking-tight">🏅 Los logros de la noche</h1>
      <div className="z-10 grid w-full max-w-[1700px] grid-cols-4 grid-rows-2 gap-5">
        {awards.slice(0, 8).map((a, i) => {
          const at = 0.6 + i * 1.1;
          const people = a.memberIds.map((id) => byId.get(id)).filter((x): x is FinalRow => !!x);
          const color = ACH_COLOR[a.key] ?? '#1ED760';
          return (
            <div
              key={a.key}
              className="anim-pop relative flex flex-col items-center gap-2 overflow-hidden rounded-[28px] border-2 p-5"
              style={{ animationDelay: `${at}s`, borderColor: `${color}AA`, background: `linear-gradient(160deg, ${color}40, rgba(255,255,255,0.03) 60%)` }}
            >
              <span className={cn('block text-7xl leading-none', people.length ? ACH_ANIM[a.key] : 'opacity-40 grayscale')} style={{ animationDelay: `${at + 0.1}s` }}>
                {a.emoji}
              </span>
              <p className="text-3xl font-black leading-tight">{a.title}</p>
              <p className="text-base font-semibold text-white/60">{a.description}</p>
              {people.length ? (
                <div className="anim-rise mt-1 flex flex-col items-center gap-1.5" style={{ animationDelay: `${at + 0.6}s` }}>
                  <div className="flex -space-x-4">
                    {people.slice(0, 3).map((p) => (
                      <Avatar key={p.id} emoji={p.emoji} color={p.color} photo={p.photoUrl} size={people.length > 1 ? 72 : 96} className="ring-4 ring-black" />
                    ))}
                  </div>
                  <p className="max-w-full truncate text-2xl font-black">
                    {people.slice(0, 3).map((p) => p.name.split(' ')[0]).join(', ')}
                    {people.length > 3 ? ` +${people.length - 3}` : ''}
                  </p>
                  <p className="rounded-full px-3 py-0.5 text-lg font-black text-black" style={{ background: color === '#7A4A1E' ? '#F59B23' : color === '#4100F5' || color === '#2D46B9' ? '#9CF0E1' : color }}>
                    {a.value} {a.unit}
                  </p>
                </div>
              ) : (
                <p className="mt-3 text-xl font-bold text-white/40">Desierto</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Final en 3 pasos (cada uno con "Siguiente"):
 *  show   → carrera al espacio → estilo Oscars con los 3 finalistas → el ganador celebrando (se queda ahí)
 *  awards → los 8 logros de la noche
 *  table  → la tabla completa (lo que se pasa en `table`)
 */
export function FinalShow({ rows, awards, step, table }: { rows: FinalRow[]; awards: FinalAward[]; step: FinalStep; table: ReactNode }) {
  const t = useClock();
  if (rows.length === 0 || step === 'table') return <>{table}</>;
  if (step === 'awards') return <FinalAchievements awards={awards} rows={rows} />;
  if (t < RACE_TOTAL) return <Race rows={rows} t={t} />;
  if (t < RACE_TOTAL + OSCARS_TOTAL) return <Oscars key="oscars" rows={rows} t={t - RACE_TOTAL} />;
  return <Winner key="winner" rows={rows} t={t - RACE_TOTAL - OSCARS_TOTAL} />;
}
