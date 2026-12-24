'use client';

import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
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
const CAM_STOP = FINAL_TIMES.camStop;
const RACE_TOTAL = FINAL_TIMES.race;
const OSCARS_TOTAL = FINAL_TIMES.oscars;

// ───────────────────────── 1) Carrera al espacio ─────────────────────────
//
// Todos suben a la misma velocidad y la cámara los sigue. Cada vez que alguien se queda (de menos a más puntos)
// se detiene con sus puntos y la cámara lo deja atrás (cae fuera de la pantalla); los que siguen se juntan
// ocupando los lugares libres y la cámara hace zoom. Con los 3 finalistas, la cámara se detiene y ellos
// siguen subiendo hasta salir por arriba (y aparecen en los Oscars).

/** Altura en pantalla (% desde abajo) donde la cámara mantiene a los que siguen subiendo. */
const CLIMB_Y = 42;
/** Cuánto baja (en % de pantalla por segundo) alguien que se quedó, al seguir la cámara a los demás. */
const SPEED = 24;

function Race({ rows, t }: { rows: FinalRow[]; t: number }) {
  // Finalistas: los 3 con más puntos. El resto se va deteniendo, de menos a más puntos (mismo puntaje = juntos).
  const plan = useMemo(() => {
    const sorted = [...rows].sort((a, b) => b.total - a.total || a.id - b.id);
    const finalists = new Set(sorted.slice(0, 3).map((r) => r.id));
    const others = sorted.filter((r) => !finalists.has(r.id)).reverse();
    const groups = [...new Set(others.map((r) => r.total))];
    const first = RACE_START + 2.5;
    const span = RACE_END - first;
    const stopAt = new Map<number, number>();
    others.forEach((r) => {
      const gi = groups.indexOf(r.total);
      stopAt.set(r.id, first + (groups.length > 1 ? (gi / (groups.length - 1)) * span : span / 2));
    });
    const order = [...rows].sort((a, b) => a.id - b.id); // orden fijo de izquierda a derecha
    return { finalists, stopAt, order };
  }, [rows]);
  const { finalists, stopAt, order } = plan;
  const n = rows.length;
  const aliveAt = (time: number) => order.filter((r) => finalists.has(r.id) || time < (stopAt.get(r.id) ?? Infinity));
  const sizeFor = (count: number) => Math.min(200, (n > 12 ? 60 : 74) * Math.sqrt(n / Math.max(1, count)));

  const climbed = (time: number) => Math.max(0, time - RACE_START);
  const camAlt = climbed(Math.min(t, CAM_STOP));
  const alive = aliveAt(t);
  const p = clamp(camAlt / (CAM_STOP - RACE_START)); // 0 = suelo, 1 = espacio

  // Recién eliminados (para el aviso de arriba)
  const recent = order.filter((r) => {
    const st = stopAt.get(r.id);
    return st !== undefined && t >= st && t < st + 2.4;
  });

  const top = p < 0.5 ? mix('#3B8BEB', '#5B1A8C', p * 2) : mix('#5B1A8C', '#05010F', (p - 0.5) * 2);
  const bottom = p < 0.5 ? mix('#9ED3FF', '#F037A5', p * 2) : mix('#F037A5', '#0B0420', (p - 0.5) * 2);
  const groundY = CLIMB_Y - 9 - camAlt * SPEED;

  return (
    <div className="relative h-dvh overflow-hidden" style={{ background: `linear-gradient(to top, ${bottom}, ${top})` }}>
      <div className="fw-starfield absolute inset-0" style={{ opacity: clamp((p - 0.25) * 1.6) }} />
      {p < 0.45 && t > RACE_START && (
        <div className="pointer-events-none absolute inset-0" style={{ opacity: 1 - p * 2.2 }}>
          {[12, 38, 66, 84].map((x, i) => (
            <span key={x} className="fw-cloud absolute h-24 w-72 rounded-full bg-white/70 blur-xl" style={{ left: `${x - 12}%`, animationDelay: `${i * 0.6}s` }} />
          ))}
        </div>
      )}
      {/* Suelo: queda atrás cuando empiezan a subir */}
      {groundY > -20 && <div className="absolute inset-x-0 bg-gradient-to-b from-[#2E7D32] to-[#1B4D1F]" style={{ bottom: 0, height: `${Math.max(0, groundY)}%` }} />}

      <div className="absolute inset-x-0 top-6 z-20 text-center">
        <p className="text-5xl font-black drop-shadow-lg">
          {t < RACE_START ? '¿Quién llegará más alto?' : t >= CAM_STOP ? '¡Se van a la gran final! 🚀' : alive.length > 3 ? '¡Rumbo al espacio!' : '¡Quedan 3 finalistas!'}
        </p>
        <p className="mt-2 text-2xl font-bold text-white/80">
          {t < RACE_START ? 'Cada uno sube según sus puntos' : alive.length > 3 ? `Siguen subiendo: ${alive.length}` : 'Uno de ellos es el gran ganador…'}
        </p>
        {recent.length > 0 && t < CAM_STOP && (
          <p key={recent.map((r) => r.id).join('-')} className="anim-pop mx-auto mt-3 w-fit rounded-full bg-black/60 px-6 py-2 text-2xl font-black">
            ✋ {recent.map((r) => r.name.split(' ')[0]).join(', ')} {recent.length > 1 ? 'se quedan' : 'se queda'} en <span className="text-[#1ED760]">{recent[0]!.total} pts</span>
          </p>
        )}
      </div>

      <div className="absolute inset-x-8 bottom-0 top-0">
        {order.map((r) => {
          const st = stopAt.get(r.id);
          const stopped = st !== undefined && t >= st;
          // Lugar horizontal: entre los que seguían vivos en ese momento (los que siguen se juntan)
          const list = stopped ? aliveAt(st! - 0.001) : alive;
          const idx = Math.max(0, list.findIndex((x) => x.id === r.id));
          const x = ((idx + 0.5) / list.length) * 100;
          const size = sizeFor(list.length);
          // Altura en pantalla: la cámara sigue a los que suben
          let alt = climbed(stopped ? st! : t);
          if (!stopped && t > CAM_STOP) alt = climbed(CAM_STOP) + Math.pow(t - CAM_STOP, 2) * 2.2; // salen por arriba
          const y = CLIMB_Y + (alt - camAlt) * SPEED;
          if (y < -40 || y > 130) return null;
          const climbing = !stopped && t > RACE_START;
          return (
            <div
              key={r.id}
              className="absolute flex flex-col items-center"
              style={{
                left: `${x}%`,
                bottom: `${y}%`,
                transform: `translateX(-50%) scale(${size / 120})`,
                transformOrigin: '50% 100%',
                transition: 'left 1.1s cubic-bezier(0.3, 1, 0.4, 1), transform 1.1s cubic-bezier(0.3, 1, 0.4, 1)',
              }}
            >
              {climbing && <span className="mb-1 h-8 w-1.5 rounded-full bg-gradient-to-t from-transparent to-[#CDF564] opacity-80" />}
              <Avatar emoji={r.emoji} color={r.color} photo={r.photoUrl} size={120} className={cn(climbing && finalists.has(r.id) && alive.length <= 3 && 'anim-glow', stopped && 'opacity-75 grayscale-[40%]')} />
              <span className="mt-1 max-w-[220px] truncate rounded-lg bg-black/60 px-2 text-3xl font-bold">{r.name.split(' ')[0]}</span>
              {stopped && <span className="anim-pop mt-1 rounded-lg bg-[#1ED760] px-3 py-0.5 text-4xl font-black text-black">{r.total} pts</span>}
              {climbing && <span className="mt-1 h-16 w-4 rounded-full bg-gradient-to-b from-[#FF6437] via-[#F5B531] to-transparent blur-[2px]" />}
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

/** Sobre dorado: se sacude, se abre la solapa y sale la tarjeta con el nombre del ganador. */
function Envelope({ name, open }: { name: string; open: boolean }) {
  return (
    <div className={cn('relative h-[260px] w-[460px]', !open && 'fw-envelope-shake')} style={{ perspective: 900 }}>
      <div className="absolute inset-0 rounded-[14px] bg-[#B8902C] shadow-[0_20px_60px_rgba(0,0,0,0.6)]" />
      {/* La tarjeta: sale hacia arriba al abrir */}
      <div
        className="absolute inset-x-6 top-4 flex h-[230px] flex-col items-center justify-center rounded-[10px] bg-[#FFF8E1] px-4 text-center text-black shadow-xl"
        style={{ transform: open ? 'translateY(-62%)' : 'translateY(0)', transition: 'transform 1.8s cubic-bezier(0.2, 1, 0.3, 1) 0.6s', zIndex: open ? 30 : 10 }}
      >
        <p className="text-lg font-extrabold uppercase tracking-[0.3em] text-[#7A5A10]">Y el ganador es</p>
        <p className="fw-gold mt-2 text-5xl font-black leading-tight" style={{ opacity: open ? 1 : 0, transition: 'opacity 0.6s ease 1.6s' }}>
          {name}
        </p>
      </div>
      {/* Bolsillo delantero */}
      <div className="absolute inset-x-0 bottom-0 z-20 h-[64%] rounded-b-[14px] bg-[#D4AC3F]" style={{ clipPath: 'polygon(0 0, 50% 45%, 100% 0, 100% 100%, 0 100%)' }} />
      {/* Solapa */}
      <div
        className="absolute inset-x-0 top-0 h-[58%] origin-top bg-[#E6C35A]"
        style={{ clipPath: 'polygon(0 0, 100% 0, 50% 100%)', transform: open ? 'rotateX(180deg)' : 'rotateX(0)', transition: 'transform 0.8s ease', zIndex: open ? 5 : 25 }}
      />
      <div className="absolute left-1/2 top-[46%] z-30 h-12 w-12 -translate-x-1/2 rounded-full bg-[#9E1B32] shadow-lg transition-opacity duration-300" style={{ opacity: open ? 0 : 1 }} />
    </div>
  );
}

function Oscars({ rows, t }: { rows: FinalRow[]; t: number }) {
  const sorted = [...rows].sort((a, b) => b.total - a.total);
  const top = sorted.slice(0, 3);
  const best = top[0]?.total ?? 0;
  const winnerIds = new Set(rows.filter((r) => r.total === best && best > 0).map((r) => r.id));
  const winnerNames = rows.filter((r) => winnerIds.has(r.id)).map((r) => r.name);
  // Orden de presentación fijo por id (no delata quién va primero). Bajan desde arriba (venían de la carrera).
  const nominees = [...top].sort((a, b) => a.id - b.id);
  const appearAt = [1.5, 3.5, 5.5];
  const envelopeAt = 8.5;
  const openAt = 14;
  const revealAt = 17;
  const revealed = t >= revealAt;

  return (
    <div className="relative flex h-dvh flex-col items-center justify-center gap-8 overflow-hidden bg-gradient-to-b from-[#120618] via-black to-[#1a0f02] p-10 text-center">
      <div className="fw-spot pointer-events-none absolute -top-20 left-1/4 h-[120vh] w-72 -rotate-12 bg-gradient-to-b from-[#F5C542]/30 to-transparent blur-2xl" />
      <div className="fw-spot pointer-events-none absolute -top-20 right-1/4 h-[120vh] w-72 rotate-12 bg-gradient-to-b from-[#F5C542]/30 to-transparent blur-2xl" style={{ animationDelay: '1.2s' }} />
      {/* Se apagan las luces mientras se abre el sobre */}
      <div className="pointer-events-none absolute inset-0 bg-black transition-opacity duration-1000" style={{ opacity: t >= envelopeAt && !revealed ? 0.55 : 0 }} />

      <div className="anim-rise z-10">
        <p className="text-3xl font-bold text-white/70">Y los nominados a…</p>
        <h1 className="fw-gold mt-2 text-7xl font-black tracking-tight">GRAN GANADOR DE LA NOCHE</h1>
      </div>

      <div className="z-10 flex items-end justify-center gap-10">
        {nominees.map((r, i) => {
          if (t < appearAt[i]!) return <div key={r.id} style={{ width: 240 }} />;
          const isWinner = winnerIds.has(r.id);
          return (
            <div
              key={r.id}
              className={cn(
                'fw-drop-in flex flex-col items-center gap-3 rounded-[28px] border-2 p-5 transition-all duration-700',
                revealed && isWinner && 'scale-110 border-[#F5C542] bg-[#F5C542]/15 shadow-[0_0_80px_rgba(245,197,66,0.6)]',
                revealed && !isWinner && 'scale-90 border-white/10 opacity-40 grayscale',
                !revealed && 'border-[#F5C542]/40 bg-white/[0.04]',
              )}
              style={{ width: 240 }}
            >
              <Avatar emoji={r.emoji} color={r.color} photo={r.photoUrl} size={t >= envelopeAt && !revealed ? 120 : 160} className={cn(revealed && isWinner && 'anim-glow', 'transition-all duration-700')} />
              <p className="text-3xl font-black">{r.name}</p>
              {revealed && isWinner && <p className="fw-gold text-2xl font-black">¡GANADOR!</p>}
            </div>
          );
        })}
      </div>

      <div className="z-10 flex min-h-[300px] flex-col items-center justify-center gap-4">
        {t >= envelopeAt && (
          <>
            <p className={cn('text-4xl font-black transition-opacity', t >= openAt ? 'opacity-0' : 'opacity-100')}>
              {t < envelopeAt + 2.5 ? 'Y el ganador es…' : '🥁 🥁 🥁'}
            </p>
            <div className="anim-pop">
              <Envelope name={winnerNames.length > 1 ? `¡Empate! ${winnerNames.join(' y ')}` : (winnerNames[0] ?? '—')} open={t >= openAt} />
            </div>
          </>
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

/** Partículas alrededor del emoji, distintas para cada logro. */
function AchParticles({ k }: { k: string }) {
  const P = ({ c, cls, style, pd }: { c: ReactNode; cls: string; style: CSSProperties; pd: number }) => (
    <span className={cn('fw-p', cls)} style={{ ...style, ['--pd' as string]: `${pd}s` }}>
      {c}
    </span>
  );
  switch (k) {
    case 'total':
      return (
        <>
          {[[-44, -20], [40, -30], [-30, 30], [46, 22]].map(([x, y], i) => (
            <P key={i} c="✨" cls="fw-p-twinkle text-2xl" pd={1 + i * 0.35} style={{ left: `calc(50% + ${x}px)`, top: `calc(50% + ${y}px)` }} />
          ))}
        </>
      );
    case 'betsWon':
      return (
        <>
          {[0, 0.7, 1.4].map((d, i) => (
            <P key={i} c="" cls="fw-p-ring text-[#1ED760]" pd={0.9 + d} style={{ left: 'calc(50% - 40px)', top: 'calc(50% - 40px)', width: 80, height: 80 }} />
          ))}
        </>
      );
    case 'votesReceived':
      return (
        <>
          {[-18, 4, 22].map((x, i) => (
            <P key={i} c="📄" cls="fw-p-paper text-xl" pd={1 + i * 0.6} style={{ left: `calc(50% + ${x}px)`, top: '10%' }} />
          ))}
        </>
      );
    case 'superLikes':
      return (
        <>
          {[0, 0.8, 1.6].map((d, i) => (
            <P key={i} c="⭐" cls="fw-p-orbit text-xl" pd={1.1 + d} style={{ left: 'calc(50% - 10px)', top: 'calc(50% - 12px)' }} />
          ))}
        </>
      );
    case 'poops':
      return (
        <>
          <P c="🪰" cls="fw-p-buzz text-xl" pd={1.1} style={{ left: 'calc(50% - 10px)', top: 'calc(50% - 10px)' }} />
          <P c="🪰" cls="fw-p-buzz text-lg" pd={1.9} style={{ left: 'calc(50% - 8px)', top: 'calc(50% - 8px)' }} />
          {[-16, 14].map((x, i) => (
            <P key={i} c="💨" cls="fw-p-stink text-xl" pd={1.2 + i * 0.9} style={{ left: `calc(50% + ${x}px)`, top: '8%' }} />
          ))}
        </>
      );
    case 'nominationsWon':
      return (
        <>
          {[-34, 30].map((x, i) => (
            <P key={i} c="🪶" cls="fw-p-feather text-xl" pd={1.2 + i * 1.4} style={{ left: `calc(50% + ${x}px)`, top: '30%' }} />
          ))}
        </>
      );
    case 'games':
      return (
        <>
          {['+1', '🕹️', '+5'].map((c, i) => (
            <P key={i} c={<b className="text-lg text-[#F037A5]">{c}</b>} cls="fw-p-up" pd={1 + i * 0.5} style={{ left: `calc(50% + ${(i - 1) * 34}px)`, top: '20%' }} />
          ))}
        </>
      );
    case 'betsLost':
      return (
        <>
          {[-36, 34, 40].map((x, i) => (
            <P key={i} c="💧" cls="fw-p-drop text-lg" pd={0.9 + i * 0.45} style={{ left: `calc(50% + ${x}px)`, top: '18%' }} />
          ))}
        </>
      );
    default:
      return null;
  }
}

export function FinalAchievements({ awards, rows }: { awards: FinalAward[]; rows: FinalRow[] }) {
  const byId = new Map(rows.map((r) => [r.id, r]));
  return (
    <div className="relative flex h-dvh flex-col items-center justify-center gap-6 overflow-hidden bg-gradient-to-b from-[#0d0a1f] via-black to-black px-10 py-6 text-center">
      <div className="fw-starfield pointer-events-none absolute inset-0 opacity-40" />
      <h1 className="anim-pop fw-gold z-10 text-5xl font-black tracking-tight">🏅 Los logros de la noche</h1>
      <div className="z-10 grid w-full max-w-[1300px] grid-cols-4 gap-4">
        {awards.slice(0, 8).map((a, i) => {
          const at = 0.6 + i * 1.1;
          const people = a.memberIds.map((id) => byId.get(id)).filter((x): x is FinalRow => !!x);
          const color = ACH_COLOR[a.key] ?? '#1ED760';
          const chip = color === '#7A4A1E' ? '#F59B23' : color === '#4100F5' || color === '#2D46B9' ? '#9CF0E1' : color;
          return (
            <div
              key={a.key}
              className="anim-pop relative flex flex-col items-center gap-1 overflow-hidden rounded-[22px] border-2 px-3 py-4"
              style={{ animationDelay: `${at}s`, borderColor: `${color}AA`, background: `linear-gradient(160deg, ${color}40, rgba(255,255,255,0.03) 60%)`, ['--d' as string]: `${at + 0.15}s` }}
            >
              <div className="relative flex h-24 w-full items-center justify-center">
                {people.length > 0 && <AchParticles k={a.key} />}
                <span className={cn('relative block text-6xl leading-none', people.length ? ACH_ANIM[a.key] : 'opacity-40 grayscale')}>{a.emoji}</span>
              </div>
              <p className="text-2xl font-black leading-tight">{a.title}</p>
              <p className="text-sm font-semibold leading-tight text-white/60">{a.description}</p>
              {people.length ? (
                <div className="anim-rise mt-2 flex items-center gap-2" style={{ animationDelay: `${at + 0.7}s` }}>
                  <div className="flex -space-x-3">
                    {people.slice(0, 3).map((p) => (
                      <Avatar key={p.id} emoji={p.emoji} color={p.color} photo={p.photoUrl} size={people.length > 1 ? 40 : 52} className="ring-2 ring-black" />
                    ))}
                  </div>
                  <div className="min-w-0 text-left">
                    <p className="max-w-[150px] truncate text-lg font-black leading-tight">
                      {people.slice(0, 2).map((p) => p.name.split(' ')[0]).join(', ')}
                      {people.length > 2 ? ` +${people.length - 2}` : ''}
                    </p>
                    <p className="w-fit rounded-full px-2 text-sm font-black text-black" style={{ background: chip }}>
                      {a.value} {a.unit}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-lg font-bold text-white/40">Desierto</p>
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
