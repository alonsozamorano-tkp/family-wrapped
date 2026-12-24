'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  MODE_INFO,
  POINTS,
  type Member,
  type MemberPublic,
  type PickItem,
  type FinalAward,
  type FinalRow,
  type Participant,
  type QuestionRow,
  type ResultRow,
  type RevealInfo,
  type ScreenData,
  type ScreenView,
} from '@fw/shared';
import { APP_NAME } from '@/lib/config';
import { formatNumber, medal } from '@/lib/format';
import { Avatar, OptionVisual } from '../Avatar';
import { IntroScreen } from './IntroScreen';
import { BackScreen, KittyScreen } from './KittyScreen';
import { TimelineShow } from './TimelineShow';
import { TrophyScreen } from './TrophyScreen';
import { JoinQr } from '../JoinQr';
import { FinalShow } from './FinalShow';
import { GuessWhoScreen } from './games/GuessWhoScreen';
import { cn } from '../ui';

const delay = (s: number): CSSProperties => ({ animationDelay: `${s}s` });

/** Segundos desde que se montó el componente (se actualiza 5 veces por segundo). */
function useElapsed() {
  const [t, setT] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const i = setInterval(() => setT((Date.now() - start) / 1000), 200);
    return () => clearInterval(i);
  }, []);
  return t;
}

function Stage({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('relative flex min-h-dvh flex-col items-center justify-center p-10 text-center', className)}>{children}</div>;
}

export function ScreenRenderer({ data }: { data: ScreenData }) {
  const { view, members } = data;
  if (!view) return <Stage><p className="text-3xl text-white/50">Cargando pantalla…</p></Stage>;
  switch (view.type) {
    case 'welcome':
      return <Welcome members={members} />;
    case 'lobby':
      return <Lobby members={members} participants={view.participants} />;
    case 'final':
      // Primero el show (carrera al espacio, Oscars, ganador) y después la tabla completa.
      return <FinalShow rows={view.rows} table={<FinalTable view={view} members={members} />} />;
    case 'preparing':
      return <Preparing aiName={view.aiName} />;
    case 'picker':
      return <Picker screen={view.screen} />;
    case 'category':
      if (view.step === 'intro') return <CategoryIntro view={view} />;
      if (view.step === 'nominees') return <Nominees view={view} />;
      return <Results view={view} />;
    case 'question':
      return view.step === 'intro' ? <QuestionIntro view={view} /> : <QuestionResults view={view} />;
    case 'round':
      return view.round.kind === 'ai' ? <Surprise view={view} members={members} /> : <Round view={view} members={members} />;
    case 'music':
      return <MusicCard view={view} />;
    case 'family':
      return <Family view={view} />;
    case 'leaderboard':
      return <Scoreboard view={view} />;
    case 'game':
      // Un componente por tipo de juego (ver components/fiesta/games).
      if (view.game.kind === 'guess_who') return <GuessWhoScreen key={view.game.gameId} game={view.game} />;
      return null;
    case 'trophy':
      return <TrophyScreen list={view.list} />;
    case 'intro':
      return <IntroScreen slide={view.slide} photos={view.photos} />;
    case 'timeline':
      return <TimelineShow events={view.events} step={view.step} yearPhrase={view.yearPhrase} />;
    case 'kitty':
      return <KittyScreen photos={view.photos} title={view.title} text={view.text} />;
    case 'back':
      return <BackScreen title={view.title} text={view.text} />;
    case 'missing':
      return (
        <Stage>
          <p className="text-3xl text-white/50">{view.message}</p>
        </Stage>
      );
  }
}

function useHost() {
  const [host, setHost] = useState('');
  useEffect(() => setHost(window.location.host), []);
  return host;
}

// ───────────── Bienvenida y sala de espera ─────────────

function Welcome({ members }: { members: MemberPublic[] }) {
  const host = useHost();
  return (
    <Stage className="gap-10">
      <h1 className="anim-pop fw-title max-w-[95vw] text-6xl font-black leading-tight tracking-tight md:text-8xl">{APP_NAME}</h1>
      <div className="flex max-w-6xl flex-wrap justify-center gap-5">
        {members.map((m, i) => (
          <div key={m.id} className="anim-rise flex flex-col items-center gap-2" style={delay(0.4 + i * 0.08)}>
            <Avatar emoji={m.emoji} color={m.color} photo={m.photoUrl} size={84} className="anim-float" />
            <span className="text-lg font-bold">{m.name}</span>
          </div>
        ))}
      </div>
      <div className="anim-rise flex items-center gap-6" style={delay(2)}>
        <JoinQr size={170} />
        <p className="text-left text-3xl text-white/70">
          Escanea el QR o entra a
          <br />
          <span className="font-black text-[#1ED760]">{host}</span>
        </p>
      </div>
    </Stage>
  );
}

function Lobby({ members, participants }: { members: MemberPublic[]; participants: Participant[] }) {
  const host = useHost();
  const online = new Set(participants.filter((p) => p.online).map((p) => p.memberId));
  const joinedOnce = new Set(participants.map((p) => p.memberId));
  return (
    <Stage className="gap-10">
      <div className="flex items-center gap-10">
        <JoinQr size={220} className="anim-pop shrink-0" />
        <div className="text-left">
          <h1 className="anim-pop text-7xl font-black">Sala de espera</h1>
          <p className="mt-3 text-3xl text-white/70">
            Escanea el QR o entra a <span className="font-black text-[#1ED760]">{host}</span>
          </p>
          <p className="mt-1 text-2xl text-white/50">Toca tu foto, confirma y entra a <b>Modo Fiesta</b></p>
        </div>
      </div>
      <div className="flex max-w-6xl flex-wrap justify-center gap-6">
        {members.map((m) => {
          const inside = online.has(m.id);
          const lost = !inside && joinedOnce.has(m.id);
          return (
            <div
              key={`${m.id}-${inside}`}
              className={cn('relative flex flex-col items-center gap-2 transition', inside ? 'anim-pop' : lost ? 'opacity-50' : 'opacity-25 grayscale')}
            >
              <Avatar emoji={m.emoji} color={m.color} photo={m.photoUrl} size={96} className={inside ? 'anim-float' : ''} />
              {lost && <span className="absolute -right-1 top-0 text-2xl">📵</span>}
              <span className="text-xl font-bold">{m.name}</span>
            </div>
          );
        })}
      </div>
      <p className="text-4xl font-black">
        {online.size} <span className="text-white/50">/ {members.length} conectados</span>
      </p>
    </Stage>
  );
}

// ───────────── Selector de la siguiente categoría ─────────────

const WHEEL_COLORS = ['#1ED760', '#e8115b', '#509bf5', '#f59b23', '#af2896', '#ff6437', '#27856a', '#8d67ab', '#dc148c', '#0d73ec', '#d84000', '#477d95'];

function Picker({ screen }: { screen: Extract<ScreenView, { type: 'picker' }>['screen'] }) {
  // Si la pantalla se abre tarde, no repetimos la animación.
  const late = Date.now() - new Date(screen.startedAt).getTime() > 14000;
  return screen.style === 'wheel' ? (
    <Wheel items={screen.items} chosen={screen.chosen} late={late} />
  ) : (
    <Slot items={screen.items} chosen={screen.chosen} late={late} />
  );
}

function ChosenBanner({ item }: { item: PickItem }) {
  return (
    <div className="anim-pop mt-8 rounded-3xl bg-party px-10 py-6 text-black">
      <p className="text-2xl font-bold uppercase tracking-widest">¡Salió!</p>
      <p className="text-5xl font-black">
        {item.emoji} {item.title}
      </p>
    </div>
  );
}

function Wheel({ items, chosen, late }: { items: PickItem[]; chosen: number; late: boolean }) {
  const n = items.length;
  const seg = 360 / n;
  const target = 360 * 6 - (chosen + 0.5) * seg;
  const [rotation, setRotation] = useState(late ? target : 0);
  const t = useElapsed();
  useEffect(() => {
    if (late) return;
    const id = setTimeout(() => setRotation(target), 150);
    return () => clearTimeout(id);
  }, [late, target]);
  const done = late || t > 6.6;
  const R = 300;
  const point = (deg: number, r = R) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return [R + r * Math.cos(a), R + r * Math.sin(a)];
  };

  return (
    <Stage>
      <h1 className="mb-6 text-5xl font-black">🎡 ¿Qué viene ahora?</h1>
      <div className="relative">
        <div className="absolute left-1/2 top-[-18px] z-10 -translate-x-1/2 text-6xl drop-shadow-lg">🔻</div>
        <svg
          width={R * 2}
          height={R * 2}
          viewBox={`0 0 ${R * 2} ${R * 2}`}
          style={{
            transform: `rotate(${rotation}deg)`,
            transition: late ? 'none' : 'transform 6.2s cubic-bezier(0.15, 0.7, 0.1, 1)',
          }}
        >
          {items.map((it, i) => {
            const [x1, y1] = point(i * seg);
            const [x2, y2] = point((i + 1) * seg);
            const [tx, ty] = point((i + 0.5) * seg, R * 0.62);
            const large = seg > 180 ? 1 : 0;
            const d = n === 1 ? `M ${R} 0 A ${R} ${R} 0 1 1 ${R - 0.01} 0 Z` : `M ${R} ${R} L ${x1} ${y1} A ${R} ${R} 0 ${large} 1 ${x2} ${y2} Z`;
            return (
              <g key={`${it.kind}-${it.id}`}>
                <path d={d} fill={WHEEL_COLORS[i % WHEEL_COLORS.length]} stroke="#0b0b0b" strokeWidth={3} />
                <text
                  x={tx}
                  y={ty}
                  fill="white"
                  fontSize={n > 8 ? 15 : 19}
                  fontWeight={800}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  transform={`rotate(${(i + 0.5) * seg} ${tx} ${ty})`}
                >
                  {it.emoji} {it.title.length > 18 ? `${it.title.slice(0, 17)}…` : it.title}
                </text>
              </g>
            );
          })}
          <circle cx={R} cy={R} r={34} fill="#0b0b0b" stroke="white" strokeWidth={4} />
        </svg>
      </div>
      {done && items[chosen] && <ChosenBanner item={items[chosen]} />}
    </Stage>
  );
}

function Slot({ items, chosen, late }: { items: PickItem[]; chosen: number; late: boolean }) {
  const n = items.length;
  const [index, setIndex] = useState(late ? chosen : 0);
  const [done, setDone] = useState(late);
  useEffect(() => {
    if (late) return;
    // ~40 pasos que se van frenando y terminan justo en la elegida (unos 9 s de suspenso).
    const steps = 40;
    const startAt = (((chosen - steps) % n) + n) % n;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let at = 0;
    for (let k = 0; k <= steps; k++) {
      at += 60 + Math.pow(k / steps, 3) * 640;
      timers.push(setTimeout(() => setIndex((startAt + k) % n), at));
    }
    timers.push(setTimeout(() => setDone(true), at + 300));
    return () => timers.forEach(clearTimeout);
  }, [late, chosen, n]);

  const at = (offset: number) => items[(((index + offset) % n) + n) % n]!;
  return (
    <Stage>
      <h1 className="mb-10 text-5xl font-black">🎰 ¿Qué viene ahora?</h1>
      <div className="w-full max-w-4xl overflow-hidden rounded-3xl border-4 border-[#1ED760] bg-white/[0.04] py-6">
        <p className="truncate text-3xl text-white/30">
          {at(-1).emoji} {at(-1).title}
        </p>
        <p className={cn('my-4 truncate text-6xl font-black', done && 'text-[#1ED760]')}>
          {at(0).emoji} {at(0).title}
        </p>
        <p className="truncate text-3xl text-white/30">
          {at(1).emoji} {at(1).title}
        </p>
      </div>
      {done && items[chosen] && <ChosenBanner item={items[chosen]} />}
    </Stage>
  );
}

// ───────────── Categorías ─────────────

type CategoryView = Extract<ScreenView, { type: 'category' }>;

function CategoryIntro({ view }: { view: CategoryView }) {
  const c = view.category;
  return (
    <Stage className="bg-gradient-to-b from-[#1ED760]/20 to-transparent">
      <span className="anim-pop text-[12rem] leading-none">{c.emoji}</span>
      <h1 className="anim-rise mt-8 max-w-6xl text-6xl font-black leading-tight md:text-8xl" style={delay(0.4)}>
        {c.title}
      </h1>
      {c.description && (
        <p className="anim-rise mt-6 max-w-4xl text-3xl text-white/70" style={delay(0.9)}>
          {c.description}
        </p>
      )}
      <p className="anim-rise mt-10 text-2xl text-white/50" style={delay(1.4)}>
        {c.section === 'family' ? '🤔 ¿Quién es más probable que…?' : `${MODE_INFO[c.mode].emoji} ${MODE_INFO[c.mode].label}`} · {view.voters} votantes
      </p>
    </Stage>
  );
}

function Nominees({ view }: { view: CategoryView }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 5000);
    return () => clearInterval(t);
  }, []);
  const reasons = view.options.flatMap((o) => o.reasons.map((r) => ({ r, label: o.label })));
  const quote = reasons.length ? reasons[tick % reasons.length] : null;
  const big = view.options.length <= 8;

  return (
    <Stage className="gap-10">
      <h1 className="anim-rise text-5xl font-black">
        {view.category.emoji} {view.category.section === 'family' ? view.category.title : 'Los nominados son…'}
      </h1>
      <div className="flex max-w-7xl flex-wrap justify-center gap-6">
        {view.options.map((o, i) => (
          <div key={o.id} className={cn('anim-pop flex flex-col items-center gap-3', big ? 'w-52' : 'w-32')} style={delay(0.5 + i * (big ? 0.35 : 0.12))}>
            <OptionVisual option={o} size={big ? 150 : 96} />
            <span className={cn('font-black leading-tight', big ? 'text-2xl' : 'text-lg')}>{o.label}</span>
            {o.nominationCount > 0 && <span className="text-lg text-white/50">🔥 {o.nominationCount}</span>}
          </div>
        ))}
      </div>
      {quote && (
        <p key={tick} className="anim-rise max-w-4xl text-3xl italic text-white/70">
          “{quote.r}” <span className="not-italic text-white/40">— sobre {quote.label}</span>
        </p>
      )}
      <p className="text-2xl text-white/50">🎰 ¿Apostaste bien? Ya vamos a ver…</p>
    </Stage>
  );
}

type RevealStyle = 'bars' | 'tie' | 'suspense' | 'podium';

/** Elige la animación según cómo vinieron los votos. */
function pickRevealStyle(results: ResultRow[]): RevealStyle {
  const top = results.filter((r) => r.rank === 1);
  if (top.length > 1) return 'tie';
  const [a, b, c] = results.map((r) => r.score);
  if (!b || b <= 0 || a! >= b * 1.8) return 'bars'; // paliza: barras donde se note la diferencia
  if (c !== undefined && c > 0 && a! - c <= Math.max(1, a! * 0.3)) return 'suspense'; // reñido: uno por uno
  return 'podium';
}

const REVEAL_DURATION: Record<RevealStyle, number> = { bars: 5.8, tie: 6.5, suspense: 11, podium: 7.5 };

function Results({ view }: { view: CategoryView }) {
  const t = useElapsed();
  const style = pickRevealStyle(view.results);
  if (view.voters === 0) {
    return (
      <Stage>
        <p className="text-5xl font-black">{view.category.title}</p>
        <p className="mt-6 text-3xl text-white/50">Nadie votó en esta categoría 🙈</p>
      </Stage>
    );
  }
  const done = t > REVEAL_DURATION[style];
  const bars = view.results.slice(0, 8).map((r) => ({
    key: r.option.id,
    visual: <OptionVisual option={r.option} size={56} />,
    label: r.option.label,
    value: r.score,
    display: r.display,
    winner: r.rank === 1,
  }));

  return (
    <Stage className="justify-start gap-6 pt-10">
      <h1 className="anim-rise text-4xl font-black text-white/80">
        {view.category.emoji} {view.category.title}
      </h1>
      <div className="flex w-full flex-1 flex-col items-center justify-center">
        {(style === 'bars' || style === 'tie') && <BarsReveal rows={bars} tie={style === 'tie'} t={t} />}
        {style === 'suspense' && <SuspenseReveal results={view.results} t={t} />}
        {style === 'podium' && <PodiumReveal results={view.results} />}
      </div>
      {done && view.reveal && <RevealPanel reveal={view.reveal} />}
    </Stage>
  );
}

interface BarRow {
  key: number | string;
  visual: ReactNode;
  label: string;
  value: number;
  display: string;
  winner: boolean;
}

function BarsReveal({ rows, tie, t, title }: { rows: BarRow[]; tie: boolean; t: number; title?: string }) {
  const max = Math.max(...rows.map((r) => r.value), 0.0001);
  const showWinner = t > 4.4;
  return (
    <div className="w-full max-w-6xl space-y-4">
      {title && <p className="mb-6 text-3xl text-white/60">{title}</p>}
      {rows.map((r, i) => (
        <div key={r.key} className="anim-rise flex items-center gap-4" style={delay(i * 0.08)}>
          <div className={cn('flex w-72 shrink-0 items-center gap-3 text-left', showWinner && r.winner && 'anim-pop')}>
            {r.visual}
            <span className={cn('truncate text-2xl font-bold', showWinner && r.winner && 'text-[#1ED760]')}>
              {showWinner && r.winner ? '👑 ' : ''}
              {r.label}
            </span>
          </div>
          <div className="h-12 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className={cn('anim-grow h-full rounded-full', r.winner ? 'bg-party' : 'bg-white/35', showWinner && r.winner && 'anim-glow')}
              style={{ '--w': `${Math.max(2, (r.value / max) * 100)}%`, animationDelay: `${0.3 + i * 0.08}s` } as CSSProperties}
            />
          </div>
          <span className={cn('w-44 shrink-0 text-left text-xl font-bold transition-opacity', t > 4 ? 'opacity-100' : 'opacity-0')}>{r.display}</span>
        </div>
      ))}
      {tie && t > 5 && <p className="anim-pop pt-6 text-7xl font-black text-amber-300">🤝 ¡EMPATE!</p>}
    </div>
  );
}

function SuspenseReveal({ results, t }: { results: ResultRow[]; t: number }) {
  const [first, second, third] = results;
  const slots: { row: ResultRow | undefined; place: number; at: number }[] = [
    { row: second, place: 2, at: 4 },
    { row: first, place: 1, at: 9 },
    { row: third, place: 3, at: 1.5 },
  ];
  return (
    <div className="flex flex-col items-center gap-10">
      <p className={cn('text-4xl font-black', t < 9 ? 'text-white/80' : 'text-[#1ED760]')}>
        {t < 6.5 ? 'Esto estuvo reñido… 😬' : t < 9 ? '🥁 Y el ganador es…' : `🎉 ¡${first?.option.label}! 🎉`}
      </p>
      <div className="flex items-end justify-center gap-10">
        {slots.map(({ row, place, at }) => {
          const shown = t >= at;
          const size = place === 1 ? 220 : 160;
          return (
            <div key={place} className="flex w-80 flex-col items-center gap-4">
              {shown && row ? (
                <div className="anim-flip flex flex-col items-center gap-3">
                  <OptionVisual option={row.option} size={size} className={place === 1 ? 'anim-glow' : ''} />
                  <p className={cn('font-black leading-tight', place === 1 ? 'text-5xl' : 'text-3xl')}>{row.option.label}</p>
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

function Podium({ row, place, at }: { row: ResultRow | undefined; place: 1 | 2 | 3; at: number }) {
  if (!row) return <div className="w-72" />;
  const height = { 1: 'h-64', 2: 'h-48', 3: 'h-36' }[place];
  const size = place === 1 ? 200 : 150;
  return (
    <div className="anim-rise flex w-72 flex-col items-center" style={delay(at)}>
      <OptionVisual option={row.option} size={size} className={place === 1 ? 'anim-glow' : ''} />
      <p className={cn('mt-4 font-black leading-tight', place === 1 ? 'text-5xl' : 'text-3xl')}>{row.option.label}</p>
      <p className="mt-1 text-xl text-white/60">{row.display}</p>
      <div className={cn('mt-4 flex w-full items-start justify-center rounded-t-2xl pt-4 text-6xl', height, place === 1 ? 'bg-party' : 'bg-white/10')}>
        {medal(row.rank)}
      </div>
    </div>
  );
}

function PodiumReveal({ results }: { results: ResultRow[] }) {
  const [first, second, third] = results;
  return (
    <div className="flex items-end justify-center gap-6">
      <Podium row={second} place={2} at={3} />
      <Podium row={first} place={1} at={5.5} />
      <Podium row={third} place={3} at={1} />
    </div>
  );
}

/** Después del resultado: ganadores y quienes acertaron la apuesta, con su +1. */
function RevealPanel({ reveal, title = '🎰 Acertaron la apuesta' }: { reveal: RevealInfo; title?: string }) {
  const people = (list: Member[], points: number, at: number) =>
    list.map((m, i) => (
      <div key={`${m.id}-${i}`} className="anim-pop relative flex flex-col items-center gap-1" style={delay(at + i * 0.15)}>
        <Avatar emoji={m.emoji} color={m.color} photo={m.photoUrl} size={64} />
        <span className="text-base font-bold">{m.name}</span>
        {points > 0 && (
          <span className="anim-points absolute -right-3 -top-4 rounded-full bg-[#1ED760] px-2 py-0.5 text-lg font-black text-black" style={delay(at + 0.4 + i * 0.15)}>
            +{points}
          </span>
        )}
      </div>
    ));

  return (
    <div className="anim-rise flex w-full max-w-6xl flex-wrap items-start justify-center gap-10 rounded-3xl bg-white/[0.06] p-6">
      {reveal.winners.length > 0 && reveal.points.win > 0 && (
        <div className="space-y-3">
          <p className="text-xl font-bold uppercase tracking-widest text-white/50">🏆 Ganador</p>
          <div className="flex flex-wrap justify-center gap-5">{people(reveal.winners, reveal.points.win, 0.2)}</div>
        </div>
      )}
      <div className="space-y-3">
        <p className="text-xl font-bold uppercase tracking-widest text-white/50">
          {title} {reveal.betCount > 0 && <span className="text-white/30">({reveal.correctBettors.length} de {reveal.betCount})</span>}
        </p>
        {reveal.correctBettors.length > 0 ? (
          <div className="flex max-w-4xl flex-wrap justify-center gap-5">{people(reveal.correctBettors, reveal.points.bet, 0.6)}</div>
        ) : (
          <p className="text-2xl text-white/60">{reveal.betCount ? 'Nadie le achuntó 😅' : 'Nadie apostó en esta'}</p>
        )}
      </div>
    </div>
  );
}

// ───────────── Preguntas de "Mi año en datos" ─────────────

type QuestionView = Extract<ScreenView, { type: 'question' }>;

function QuestionIntro({ view }: { view: QuestionView }) {
  const q = view.question;
  return (
    <Stage className="bg-gradient-to-b from-sky-500/20 to-transparent">
      <span className="anim-pop text-[10rem] leading-none">{q.kind === 'number' ? '📈' : q.kind === 'photo' ? '📸' : '📋'}</span>
      <h1 className="anim-rise mt-8 max-w-6xl text-6xl font-black leading-tight" style={delay(0.4)}>
        {q.prompt}
      </h1>
      <p className="anim-rise mt-8 text-3xl text-white/60" style={delay(1)}>
        {view.rows.length} {q.kind === 'photo' ? 'fotos' : 'respondieron'}{q.kind === 'number' ? ' · ¿Quién tendrá el número más alto? 🎰' : ''}
      </p>
    </Stage>
  );
}

function QuestionResults({ view }: { view: QuestionView }) {
  const t = useElapsed();
  const q = view.question;
  if (view.rows.length === 0) {
    return (
      <Stage>
        <p className="text-5xl font-black">{q.prompt}</p>
        <p className="mt-6 text-3xl text-white/50">Nadie respondió 🙈</p>
      </Stage>
    );
  }

  if (q.kind === 'song') return <SongWall prompt={q.prompt} rows={view.rows} />;

  if (q.kind === 'photo') {
    const rows = view.rows.slice(0, 12);
    return (
      <Stage className="justify-start gap-6 pt-8">
        <h1 className="text-4xl font-black text-white/80">📸 {q.prompt}</h1>
        <div className={cn('grid w-full max-w-7xl gap-4', rows.length > 6 ? 'grid-cols-4' : 'grid-cols-3')}>
          {rows.map((r, i) => (
            <div key={r.member.id} className="anim-flip overflow-hidden rounded-2xl bg-white/[0.07]" style={delay(0.3 + i * 0.4)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={r.valueText} alt="" className="aspect-[4/3] w-full object-cover" />
              <p className="anim-rise flex items-center gap-2 p-3 text-xl font-bold" style={delay(1.5 + rows.length * 0.4 + i * 0.5)}>
                <Avatar emoji={r.member.emoji} color={r.member.color} photo={r.member.photoUrl} size={32} /> {r.member.name}
              </p>
            </div>
          ))}
        </div>
      </Stage>
    );
  }

  if (q.kind === 'text' || q.kind === 'date') {
    return (
      <Stage className="justify-start gap-8 pt-10">
        <h1 className="text-4xl font-black text-white/80">📋 {q.prompt}</h1>
        <div className="grid w-full max-w-7xl grid-cols-4 gap-4">
          {view.rows.slice(0, 16).map((r, i) => (
            <div key={r.member.id} className="anim-flip rounded-2xl bg-white/[0.07] p-5 text-left" style={delay(0.3 + i * 0.5)}>
              <p className="text-2xl font-bold leading-snug">“{r.valueText}”</p>
              <p className="anim-rise mt-3 flex items-center gap-2 text-lg text-white/60" style={delay(2 + i * 0.5)}>
                <Avatar emoji={r.member.emoji} color={r.member.color} photo={r.member.photoUrl} size={28} /> {r.member.name}
              </p>
            </div>
          ))}
        </div>
      </Stage>
    );
  }

  if (q.kind === 'choice') {
    const counts = q.choices.map((c) => ({ c, people: view.rows.filter((r) => r.valueText === c) })).sort((a, b) => b.people.length - a.people.length);
    const top = counts[0]?.people.length ?? 0;
    return (
      <Stage className="justify-start gap-8 pt-10">
        <h1 className="text-4xl font-black text-white/80">📋 {q.prompt}</h1>
        <BarsReveal
          t={t}
          tie={false}
          rows={counts.map((x, i) => ({
            key: i,
            visual: (
              <span className="flex -space-x-2">
                {x.people.slice(0, 3).map((p) => (
                  <Avatar key={p.member.id} emoji={p.member.emoji} color={p.member.color} photo={p.member.photoUrl} size={36} />
                ))}
              </span>
            ),
            label: x.c,
            value: x.people.length,
            display: `${x.people.length} · ${x.people.map((p) => p.member.name.split(' ')[0]).join(', ')}`,
            winner: x.people.length === top && top > 0,
          }))}
        />
      </Stage>
    );
  }

  const unit = q.unit ? ` ${q.unit}` : '';
  return (
    <Stage className="justify-start gap-6 pt-10">
      <h1 className="text-4xl font-black text-white/80">📈 {q.prompt}</h1>
      <div className="flex w-full flex-1 flex-col items-center justify-center">
        <BarsReveal
          t={t}
          tie={view.rows.filter((r) => r.rank === 1).length > 1}
          rows={view.rows.slice(0, 10).map((r) => ({
            key: r.member.id,
            visual: <Avatar emoji={r.member.emoji} color={r.member.color} photo={r.member.photoUrl} size={52} />,
            label: r.member.name,
            value: r.valueNum ?? 0,
            display: `${formatNumber(r.valueNum ?? 0)}${unit}`,
            winner: r.rank === 1,
          }))}
        />
      </div>
      {t > 6 && view.reveal && <RevealPanel reveal={view.reveal} />}
    </Stage>
  );
}

// ───────────── Rondas ─────────────

type RoundView = Extract<ScreenView, { type: 'round' }>;

function Round({ view, members }: { view: RoundView; members: MemberPublic[] }) {
  const { round, counts, answeredMemberIds, eligible } = view;
  const revealed = round.status === 'revealed';
  const d = round.detail as {
    minutes?: number | null;
    topArtists?: string[];
    topSongs?: string[];
    topGenre?: string;
    note?: string;
  };
  const correct = round.choices.find((c) => c.id === round.correctChoice);
  const answered = members.filter((m) => answeredMemberIds.includes(m.id));
  const distribution = round.choices
    .map((c) => ({ c, n: counts[c.id] ?? 0 }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, 6);
  const maxN = Math.max(1, ...distribution.map((x) => x.n));

  return (
    <Stage className="gap-8">
      <h1 className="anim-rise max-w-6xl text-6xl font-black leading-tight">{round.prompt}</h1>

      {round.kind === 'music' && (
        <div className="anim-rise grid w-full max-w-5xl grid-cols-2 gap-8 rounded-3xl bg-gradient-to-br from-[#1ED760]/30 to-purple-700/20 p-10 text-left" style={delay(0.4)}>
          <div>
            <p className="text-xl font-bold uppercase tracking-widest text-white/50">Top artistas</p>
            <ol className="mt-3 space-y-1 text-3xl font-bold">
              {(d.topArtists ?? []).map((a, i) => (
                <li key={i}>
                  {i + 1}. {a}
                </li>
              ))}
            </ol>
          </div>
          <div>
            <p className="text-xl font-bold uppercase tracking-widest text-white/50">Top canciones</p>
            <ol className="mt-3 space-y-1 text-2xl">
              {(d.topSongs ?? []).map((s, i) => (
                <li key={i}>
                  {i + 1}. {s}
                </li>
              ))}
            </ol>
          </div>
          <p className="text-2xl">
            ⏱️ <b>{d.minutes != null ? formatNumber(d.minutes) : '?'}</b> minutos
          </p>
          {d.topGenre && <p className="text-2xl">🎵 {d.topGenre}</p>}
          {revealed && d.note && <p className="col-span-2 text-2xl italic text-white/70">“{d.note}”</p>}
        </div>
      )}

      {round.kind !== 'music' && !revealed && (
        <div className="flex max-w-6xl flex-wrap justify-center gap-4">
          {round.choices.map((c, i) => (
            <div key={c.id} className="anim-pop flex w-32 flex-col items-center gap-2" style={delay(0.3 + i * 0.05)}>
              {c.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.imageUrl} alt="" className="h-20 w-20 rounded-xl object-cover" />
              ) : (
                <Avatar emoji={c.emoji} color={c.color} name={c.label} size={80} />
              )}
              <span className="text-lg font-bold">{c.label}</span>
            </div>
          ))}
        </div>
      )}

      {!revealed && (
        <div className="space-y-3">
          <p className="text-3xl font-bold">
            {round.status === 'open' ? '📱 Respondan en sus celulares' : '⏱️ Respuestas cerradas'} · {answeredMemberIds.length}/{eligible}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {answered.map((m) => (
              <Avatar key={m.id} emoji={m.emoji} color={m.color} photo={m.photoUrl} name={m.name} size={44} className="anim-pop" />
            ))}
          </div>
        </div>
      )}

      {revealed && (
        <div className="flex flex-wrap items-center justify-center gap-16">
          {correct && (
            <div className="anim-pop flex flex-col items-center gap-3">
              <p className="text-2xl uppercase tracking-widest text-white/50">Respuesta</p>
              {correct.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={correct.imageUrl} alt="" className="anim-glow h-44 w-44 rounded-3xl object-cover" />
              ) : (
                <Avatar emoji={correct.emoji} color={correct.color} size={170} className="anim-glow" />
              )}
              <p className="text-6xl font-black text-[#1ED760]">{correct.label}</p>
              <p className="text-2xl text-white/60">
                {counts[correct.id] ?? 0} de {answeredMemberIds.length} acertaron
              </p>
            </div>
          )}
          {distribution.length > 0 && (
            <div className="anim-rise w-[32rem] space-y-3 text-left" style={delay(0.8)}>
              <p className="text-xl uppercase tracking-widest text-white/50">{correct ? 'Lo que votaron' : 'La familia dice'}</p>
              {distribution.map(({ c, n }) => (
                <div key={c.id} className="flex items-center gap-3">
                  <span className="w-40 truncate text-xl font-bold">{c.label}</span>
                  <div className="h-8 flex-1 overflow-hidden rounded-full bg-white/10">
                    <div
                      className={cn('h-full rounded-full', c.id === round.correctChoice ? 'bg-[#1ED760]' : 'bg-white/40')}
                      style={{ width: `${(n / maxN) * 100}%` }}
                    />
                  </div>
                  <span className="w-8 text-xl font-black">{n}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Stage>
  );
}

// ───────────── Música ─────────────

function MusicCard({ view }: { view: Extract<ScreenView, { type: 'music' }> }) {
  const e = view.entry;
  if (!e) {
    return (
      <Stage>
        <p className="text-4xl text-white/50">Esta persona no ha cargado su música 🙈</p>
      </Stage>
    );
  }
  return (
    <Stage className="gap-8">
      <div className="anim-pop flex items-center gap-6">
        <Avatar emoji={e.emoji} color={e.color} photo={e.photoUrl} size={140} />
        <div className="text-left">
          <p className="text-2xl uppercase tracking-widest text-white/50">El 2026 de</p>
          <p className="text-7xl font-black">{e.name}</p>
        </div>
      </div>
      {e.minutes != null && (
        <p className="anim-rise text-5xl" style={delay(0.6)}>
          <span className="font-black text-[#1ED760]">{formatNumber(e.minutes)}</span> minutos escuchados
        </p>
      )}
      <div className="grid w-full max-w-5xl grid-cols-2 gap-10 text-left">
        <div className="anim-rise" style={delay(1.2)}>
          <p className="text-xl font-bold uppercase tracking-widest text-white/50">Top artistas</p>
          <ol className="mt-3 space-y-2 text-4xl font-bold">
            {e.topArtists.map((a, i) => (
              <li key={i}>
                <span className="text-white/40">{i + 1}</span> {a}
              </li>
            ))}
          </ol>
        </div>
        <div className="anim-rise" style={delay(1.8)}>
          <p className="text-xl font-bold uppercase tracking-widest text-white/50">Top canciones</p>
          <ol className="mt-3 space-y-2 text-3xl">
            {e.topSongs.map((s, i) => (
              <li key={i}>
                <span className="text-white/40">{i + 1}</span> {s}
              </li>
            ))}
          </ol>
        </div>
      </div>
      {e.topGenre && (
        <p className="anim-rise text-3xl" style={delay(2.4)}>
          Género del año: <b className="text-[#1ED760]">{e.topGenre}</b>
        </p>
      )}
      {e.note && (
        <p className="anim-rise max-w-4xl text-3xl italic text-white/70" style={delay(3)}>
          “{e.note}”
        </p>
      )}
    </Stage>
  );
}

// ───────────── Estadísticas y tabla de puntuaciones ─────────────

function StatCard({ label, value, at }: { label: string; value: ReactNode; at: number }) {
  return (
    <div className="anim-pop rounded-3xl bg-white/[0.07] p-8" style={delay(at)}>
      <p className="text-xl uppercase tracking-widest text-white/50">{label}</p>
      <p className="mt-2 text-6xl font-black">{value}</p>
    </div>
  );
}

function PersonList({ title, rows, at }: { title: string; rows: { id: number; name: string; emoji: string; color: string; photoUrl: string | null; v: string }[]; at: number }) {
  if (!rows.length) return null;
  return (
    <div className="anim-rise rounded-3xl bg-white/[0.05] p-6 text-left" style={delay(at)}>
      <p className="mb-3 text-xl font-bold uppercase tracking-widest text-white/50">{title}</p>
      {rows.map((r, i) => (
        <div key={r.id} className="flex items-center gap-3 py-1 text-2xl">
          <span>{medal(i + 1)}</span>
          <Avatar emoji={r.emoji} color={r.color} photo={r.photoUrl} size={40} />
          <span className="flex-1 font-bold">{r.name}</span>
          <span className="text-white/60">{r.v}</span>
        </div>
      ))}
    </div>
  );
}

function Family({ view }: { view: Extract<ScreenView, { type: 'family' }> }) {
  const s = view.stats;
  return (
    <Stage className="gap-8">
      <h1 className="anim-rise text-6xl font-black">📊 La familia en números</h1>
      <div className="grid w-full max-w-6xl grid-cols-4 gap-4">
        <StatCard label="Minutos de música" value={formatNumber(s.totals.minutes)} at={0.3} />
        <StatCard label="Votos" value={formatNumber(s.totals.votes)} at={0.6} />
        <StatCard label="Nominaciones" value={formatNumber(s.totals.nominations)} at={0.9} />
        <StatCard label="Apuestas" value={formatNumber(s.totals.comments)} at={1.2} />
      </div>
      <div className="grid w-full max-w-6xl grid-cols-3 gap-4">
        <PersonList title="Más melómanos" at={1.8} rows={s.topListeners.map((r) => ({ ...r, v: `${formatNumber(r.minutes)} min` }))} />
        <PersonList title="Más nominadores" at={2.4} rows={s.topCommenters.map((r) => ({ ...r, v: `${r.n}` }))} />
        <PersonList title="Más votadores" at={3} rows={s.topVoters.map((r) => ({ ...r, v: `${r.n}` }))} />
      </div>
      {s.topArtists.length > 0 && (
        <p className="anim-rise text-3xl" style={delay(3.6)}>
          Artistas de la familia: <b className="text-[#1ED760]">{s.topArtists.map((a) => a.label).join(' · ')}</b>
        </p>
      )}
    </Stage>
  );
}

function Scoreboard({ view }: { view: Extract<ScreenView, { type: 'leaderboard' }> }) {
  const rows = view.rows.slice(0, 16);
  const cols = rows.length > 8;
  return (
    <Stage className="gap-8">
      <h1 className="anim-rise text-6xl font-black">🏅 Tabla de puntuaciones</h1>
      <p className="text-xl text-white/50">🎰 apuestas acertadas · 🏆 categorías ganadas · ✨ sorpresas · 🎮 juegos</p>
      <div className={cn('grid w-full gap-3', cols ? 'max-w-7xl grid-cols-2' : 'max-w-3xl grid-cols-1')}>
        {rows.map((r, i) => {
          const rank = 1 + view.rows.filter((x) => x.total > r.total).length;
          return (
            <div
              key={r.id}
              className={cn('anim-rise flex items-center gap-4 rounded-2xl px-6 py-3 text-2xl', rank === 1 ? 'bg-party text-black' : 'bg-white/[0.06]')}
              style={delay(0.2 + (rows.length - i) * 0.15)}
            >
              <span className="w-12 font-black">{medal(rank)}</span>
              <Avatar emoji={r.emoji} color={r.color} photo={r.photoUrl} size={48} />
              <span className="min-w-0 flex-1 truncate text-left font-bold">{r.name}</span>
              <span className={cn('text-base', rank === 1 ? 'text-black/60' : 'text-white/50')}>
                🎰{r.bets} 🏆{r.wins} ✨{r.surprises} 🎮{r.games}
              </span>
              <span className="w-24 text-right font-black">{r.total} pts</span>
            </div>
          );
        })}
      </div>
    </Stage>
  );
}

// ───────────── Tabla final (estilo Mario Party) ─────────────

const FINAL_COLUMNS: { key: keyof FinalRow; emoji: string; label: string }[] = [
  { key: 'wins', emoji: '🏆', label: 'Categorías ganadas' },
  { key: 'betsWon', emoji: '🎯', label: 'Apuestas ganadas' },
  { key: 'betsLost', emoji: '❌', label: 'Apuestas perdidas' },
  { key: 'nominations', emoji: '📣', label: 'Nominaciones hechas' },
  { key: 'nominationsWon', emoji: '🦅', label: 'Nominaciones ganadoras' },
  { key: 'votesWithWinner', emoji: '🐑', label: 'Votos al ganador' },
  { key: 'surprises', emoji: '✨', label: 'Sorpresas' },
  { key: 'trophies', emoji: '🏆', label: 'Trofeos' },
  { key: 'games', emoji: '🎮', label: 'Juegos' },
];

function FinalTable({ view, members }: { view: Extract<ScreenView, { type: 'final' }>; members: MemberPublic[] }) {
  const t = useElapsed();
  const step = 1.6; // segundos entre columna y columna
  const colAt = (i: number) => 2 + i * step;
  const totalAt = colAt(FINAL_COLUMNS.length) + 0.6;
  const ranksAt = totalAt + 2;
  const awardsAt = ranksAt + 3;
  const showAwards = t > awardsAt;
  const rows = view.rows;
  const compact = rows.length > 12;
  const byId = new Map(members.map((m) => [m.id, m]));
  const winners = rows.filter((r) => r.rank === 1);

  // Líder de cada columna (para resaltarlo como "estrella")
  const leaders = Object.fromEntries(
    FINAL_COLUMNS.map((c) => {
      const max = Math.max(0, ...rows.map((r) => Number(r[c.key])));
      return [c.key, max];
    }),
  ) as Record<string, number>;

  if (showAwards) return <FinalAwards awards={view.awards} winners={winners} byId={byId} />;

  return (
    <Stage className="justify-start gap-5 pt-8">
      <h1 className="anim-pop text-6xl font-black">🏁 Resultados finales</h1>
      <div className="w-full max-w-[1500px] overflow-hidden rounded-3xl bg-white/[0.04]">
        <div className="grid items-end gap-2 border-b border-white/10 px-5 py-3 text-left" style={{ gridTemplateColumns: `70px minmax(220px,1.6fr) repeat(${FINAL_COLUMNS.length}, 1fr) 110px` }}>
          <span />
          <span className="text-lg font-bold text-white/50">Jugador</span>
          {FINAL_COLUMNS.map((c, i) => (
            <span key={c.key} className={cn('text-center text-sm font-bold leading-tight transition', t > colAt(i) ? 'text-white' : 'text-white/20')}>
              <span className="block text-3xl">{c.emoji}</span>
              {c.label}
            </span>
          ))}
          <span className={cn('text-center text-lg font-black transition', t > totalAt ? 'text-[#1ED760]' : 'text-white/20')}>Total</span>
        </div>
        {rows.map((r, ri) => (
          <div
            key={r.id}
            className={cn(
              'anim-rise grid items-center gap-2 px-5 text-left',
              compact ? 'py-1.5 text-xl' : 'py-2.5 text-2xl',
              t > ranksAt && r.rank === 1 ? 'bg-party text-black' : ri % 2 ? 'bg-white/[0.03]' : '',
            )}
            style={{ gridTemplateColumns: `70px minmax(220px,1.6fr) repeat(${FINAL_COLUMNS.length}, 1fr) 110px`, animationDelay: `${0.2 + (rows.length - ri) * 0.06}s` }}
          >
            <span className={cn('text-center font-black', t > ranksAt ? 'anim-pop' : 'text-white/20')}>{t > ranksAt ? medal(r.rank) : '?'}</span>
            <span className="flex min-w-0 items-center gap-3 font-bold">
              <Avatar emoji={r.emoji} color={r.color} photo={r.photoUrl} size={compact ? 36 : 46} />
              <span className="truncate">{r.name}</span>
            </span>
            {FINAL_COLUMNS.map((c, i) => {
              const v = Number(r[c.key]);
              const shown = t > colAt(i);
              const star = shown && v > 0 && v === leaders[c.key];
              return (
                <span key={c.key} className={cn('text-center font-black tabular-nums', !shown && 'opacity-0', shown && 'anim-pop', star && 'text-amber-300')} style={delay(colAt(i) + ri * 0.03)}>
                  {shown ? v : ''}
                  {star && ' ⭐'}
                </span>
              );
            })}
            <span className={cn('text-center text-3xl font-black tabular-nums', t > totalAt ? 'anim-pop' : 'opacity-0')}>{t > totalAt ? r.total : ''}</span>
          </div>
        ))}
      </div>
      {t > ranksAt && winners.length > 0 && (
        <p className="anim-pop text-5xl font-black text-[#1ED760]">
          🎉 {winners.length > 1 ? '¡Empate! ' : '¡Ganó '}
          {winners.map((w) => w.name).join(' y ')}
          {winners.length > 1 ? '' : '!'} 🎉
        </p>
      )}
    </Stage>
  );
}

function FinalAwards({ awards, winners, byId }: { awards: FinalAward[]; winners: FinalRow[]; byId: Map<number, MemberPublic> }) {
  return (
    <Stage className="gap-8">
      <h1 className="anim-pop text-6xl font-black">⭐ Premios especiales</h1>
      <div className="grid w-full max-w-7xl grid-cols-3 gap-5">
        {awards.map((a, i) => (
          <div key={a.key} className="anim-flip rounded-3xl bg-white/[0.07] p-6" style={delay(0.4 + i * 0.8)}>
            <p className="text-6xl">{a.emoji}</p>
            <p className="mt-2 text-3xl font-black">{a.title}</p>
            <p className="text-lg text-white/50">
              {a.description} ({a.value})
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-4">
              {a.memberIds.map((id) => {
                const m = byId.get(id);
                return m ? (
                  <div key={id} className="flex flex-col items-center gap-1">
                    <Avatar emoji={m.emoji} color={m.color} photo={m.photoUrl} size={72} />
                    <span className="text-lg font-bold">{m.name}</span>
                  </div>
                ) : null;
              })}
            </div>
          </div>
        ))}
      </div>
      {winners.length > 0 && (
        <div className="anim-rise flex flex-col items-center gap-3" style={delay(0.8 + awards.length * 0.8)}>
          <p className="text-2xl font-bold uppercase tracking-widest text-white/50">👑 Campeón de la familia 2026</p>
          <div className="flex gap-8">
            {winners.map((w) => (
              <div key={w.id} className="flex flex-col items-center gap-2">
                <Avatar emoji={w.emoji} color={w.color} photo={w.photoUrl} size={150} className="anim-glow" />
                <p className="text-5xl font-black text-[#1ED760]">{w.name}</p>
                <p className="text-2xl text-white/60">{w.total} pts</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </Stage>
  );
}

// ───────────── Sorpresas de Claude ─────────────

function Preparing({ aiName }: { aiName: string }) {
  const t = useElapsed();
  const lines = ['Leyendo las nominaciones…', 'Revisando quién votó por quién…', 'Sumando los datos del año…', 'Inventando preguntas sorpresa…', 'Casi listo…'];
  return (
    <Stage className="bg-party gap-8 text-black">
      <p className="anim-float text-[9rem] leading-none">✨</p>
      <h1 className="anim-pop text-8xl font-black">Preparando la fiesta…</h1>
      <p key={Math.floor(t / 3)} className="anim-rise text-4xl font-bold">
        {lines[Math.min(lines.length - 1, Math.floor(t / 3))]}
      </p>
      <p className="text-2xl font-semibold opacity-70">{aiName} está preparando preguntas con todo lo que respondieron</p>
      <span className="h-14 w-14 animate-spin rounded-full border-8 border-black/20 border-t-black" />
    </Stage>
  );
}

function Surprise({ view, members }: { view: RoundView; members: MemberPublic[] }) {
  const t = useElapsed();
  const { round, counts, answeredMemberIds, eligible, surprise } = view;
  const revealed = round.status === 'revealed';
  const name = surprise?.aiName ?? 'Sorpresa';
  const isNumber = surprise?.answerType === 'number';
  const answered = members.filter((m) => answeredMemberIds.includes(m.id));

  // Al abrir: pantalla de "¡SORPRESA!" por unos segundos.
  if (round.status === 'open' && t < 3.5 && answeredMemberIds.length === 0) {
    return (
      <Stage className="bg-party text-black">
        <p className="anim-pop text-[10rem] leading-none">✨</p>
        <h1 className="anim-pop text-9xl font-black uppercase tracking-tight">¡{name}!</h1>
        <p className="anim-rise mt-6 text-4xl font-bold" style={delay(1)}>
          Una pregunta que nadie vio venir…
        </p>
      </Stage>
    );
  }

  const correct = !isNumber ? round.choices.find((c) => c.id === round.correctChoice) : null;
  return (
    <Stage className="gap-8 bg-gradient-to-b from-fuchsia-600/25 to-transparent">
      <p className="rounded-full bg-party px-6 py-2 text-2xl font-black uppercase text-black">✨ {name}</p>
      <h1 className="anim-rise max-w-6xl text-6xl font-black leading-tight">{round.prompt}</h1>

      {!revealed && !isNumber && (
        <div className="flex max-w-6xl flex-wrap justify-center gap-6">
          {round.choices.map((c, i) => (
            <div key={c.id} className="anim-pop flex w-40 flex-col items-center gap-2" style={delay(0.2 + i * 0.1)}>
              <Avatar emoji={c.emoji} color={c.color} photo={c.imageUrl} name={c.label} size={110} />
              <span className="text-2xl font-bold">{c.label}</span>
            </div>
          ))}
        </div>
      )}
      {!revealed && isNumber && <p className="anim-pop text-7xl">🔢</p>}

      {!revealed && (
        <div className="space-y-3">
          <p className="text-3xl font-bold">
            {round.status === 'open' ? (isNumber ? '📱 Escribe tu número en el celular' : '📱 Elige en tu celular') : '⏱️ Respuestas cerradas'} ·{' '}
            {answeredMemberIds.length}/{eligible}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {answered.map((m) => (
              <Avatar key={m.id} emoji={m.emoji} color={m.color} photo={m.photoUrl} name={m.name} size={48} className="anim-pop" />
            ))}
          </div>
        </div>
      )}

      {revealed && surprise && (
        <div className="flex w-full max-w-6xl flex-col items-center gap-6">
          {isNumber ? (
            <div className="anim-pop text-center">
              <p className="text-2xl uppercase tracking-widest text-white/50">Respuesta</p>
              <p className="text-[9rem] font-black leading-none text-[#1ED760]">
                {formatNumber(surprise.correctNumber ?? 0)}
                {surprise.unit && <span className="ml-4 text-5xl text-white/60">{surprise.unit}</span>}
              </p>
            </div>
          ) : (
            correct && (
              <div className="anim-pop flex flex-col items-center gap-3">
                <Avatar emoji={correct.emoji} color={correct.color} photo={correct.imageUrl} size={170} className="anim-glow" />
                <p className="text-6xl font-black text-[#1ED760]">{correct.label}</p>
                <p className="text-2xl text-white/60">
                  {counts[correct.id] ?? 0} de {answeredMemberIds.length} acertaron
                </p>
              </div>
            )
          )}
          {surprise.explanation && (
            <p className="anim-rise max-w-4xl text-3xl italic text-white/70" style={delay(1)}>
              💡 {surprise.explanation}
            </p>
          )}
          {isNumber && surprise.guesses.length > 0 && (
            <div className="anim-rise flex max-w-6xl flex-wrap justify-center gap-3" style={delay(1.6)}>
              {surprise.guesses.slice(0, 16).map((g) => {
                const win = surprise.winners.some((w) => w.id === g.member.id);
                return (
                  <span key={g.member.id} className={cn('flex items-center gap-2 rounded-full px-4 py-2 text-xl font-bold', win ? 'fw-b-selected' : 'fw-b-secondary')}>
                    <Avatar emoji={g.member.emoji} color={g.member.color} photo={g.member.photoUrl} size={32} />
                    {g.member.name.split(' ')[0]}: {formatNumber(g.value)}
                  </span>
                );
              })}
            </div>
          )}
          <div className="anim-rise" style={delay(2.4)}>
            <RevealPanel reveal={{ winners: [], correctBettors: surprise.winners, betCount: answeredMemberIds.length, points: { win: 0, bet: POINTS.surprise } }} title={isNumber ? '✨ Los más cercanos' : '✨ Acertaron'} />
          </div>
        </div>
      )}
    </Stage>
  );
}


/**
 * Tele: "¿Cuál fue tu canción del año?" — muro de carátulas. Cada 9 s se destaca una canción
 * (grande, con su dueño) y suena su pedacito de 30 s de Deezer.
 */
function SongWall({ prompt, rows }: { prompt: string; rows: QuestionRow[] }) {
  const list = rows.slice(0, 16);
  const [i, setI] = useState(-1);
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    const first = setTimeout(() => setI(0), 2500);
    const t = setInterval(() => setI((x) => (x + 1) % Math.max(1, list.length)), 9000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
      audio.current?.pause();
    };
  }, [list.length]);
  const cur = i >= 0 ? list[i] : undefined;
  useEffect(() => {
    audio.current?.pause();
    const url = cur?.valueMedia?.preview;
    if (!url) return;
    const a = new Audio(url);
    a.volume = 0.8;
    audio.current = a;
    void a.play().catch(() => {});
    return () => a.pause();
  }, [cur]);

  return (
    <Stage className="justify-start gap-6 pt-8">
      <h1 className="text-4xl font-black text-white/80">🎵 {prompt}</h1>
      {cur && (
        <div key={i} className="anim-pop flex items-center gap-8 rounded-3xl bg-white/[0.08] p-6 pr-10">
          {cur.valueMedia?.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cur.valueMedia.wide ?? cur.valueMedia.image} alt="" className="h-56 w-56 rounded-2xl object-cover shadow-2xl" />
          ) : (
            <span className="flex h-56 w-56 items-center justify-center rounded-2xl bg-white/10 text-8xl">🎵</span>
          )}
          <div className="max-w-2xl text-left">
            <p className="fw-title text-6xl font-black leading-tight">{cur.valueMedia?.title ?? cur.valueText}</p>
            {cur.valueMedia?.subtitle && <p className="mt-2 text-3xl font-bold text-white/70">{cur.valueMedia.subtitle}</p>}
            <p className="mt-6 flex items-center gap-3 text-3xl font-bold">
              <Avatar emoji={cur.member.emoji} color={cur.member.color} photo={cur.member.photoUrl} size={56} /> {cur.member.name}
            </p>
          </div>
        </div>
      )}
      <div className="flex max-w-7xl flex-wrap justify-center gap-3">
        {list.map((r, k) => (
          <div key={r.member.id} className={cn('anim-flip transition-all duration-500', k === i ? 'scale-110 opacity-100' : 'opacity-50')} style={delay(0.2 + k * 0.15)}>
            {r.valueMedia?.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={r.valueMedia.image} alt="" className="h-24 w-24 rounded-xl object-cover" />
            ) : (
              <span className="flex h-24 w-24 items-center justify-center rounded-xl bg-white/10 p-2 text-center text-xs font-bold">{r.valueText}</span>
            )}
          </div>
        ))}
      </div>
      <p className="text-sm text-white/35">Música de Deezer</p>
    </Stage>
  );
}
