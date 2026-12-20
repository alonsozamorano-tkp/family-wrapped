'use client';

import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { MODE_INFO, type MemberPublic, type ResultRow, type ScreenData, type ScreenView } from '@fw/shared';
import { APP_NAME } from '@/lib/config';
import { formatNumber, medal } from '@/lib/format';
import { Avatar, OptionVisual } from '../Avatar';
import { cn } from '../ui';

const delay = (s: number): CSSProperties => ({ animationDelay: `${s}s` });

function Stage({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('flex min-h-dvh flex-col items-center justify-center p-10 text-center', className)}>{children}</div>;
}

export function ScreenRenderer({ data }: { data: ScreenData }) {
  const { view, members } = data;
  switch (view.type) {
    case 'welcome':
      return <Welcome members={members} />;
    case 'category':
      if (view.step === 'intro') return <CategoryIntro view={view} />;
      if (view.step === 'nominees') return <Nominees view={view} />;
      return <Results view={view} />;
    case 'round':
      return <Round view={view} members={members} />;
    case 'music':
      return <MusicCard view={view} />;
    case 'family':
      return <Family view={view} />;
    case 'leaderboard':
      return <Leaderboard view={view} />;
    case 'missing':
      return (
        <Stage>
          <p className="text-3xl text-white/50">{view.message}</p>
        </Stage>
      );
  }
}

// ───────────── Bienvenida ─────────────

function Welcome({ members }: { members: MemberPublic[] }) {
  const [origin, setOrigin] = useState('');
  useEffect(() => setOrigin(window.location.host), []);
  return (
    <Stage className="gap-10">
      <h1 className="anim-pop bg-party bg-clip-text text-7xl font-black tracking-tight text-transparent md:text-9xl">{APP_NAME}</h1>
      <div className="flex max-w-6xl flex-wrap justify-center gap-5">
        {members.map((m, i) => (
          <div key={m.id} className="anim-rise flex flex-col items-center gap-2" style={delay(0.4 + i * 0.08)}>
            <Avatar emoji={m.emoji} color={m.color} size={84} className="anim-float" />
            <span className="text-lg font-bold">{m.name}</span>
          </div>
        ))}
      </div>
      <p className="anim-rise text-3xl text-white/70" style={delay(2)}>
        Entra desde tu celular: <span className="font-black text-[#1ed760]">{origin}</span>
      </p>
    </Stage>
  );
}

// ───────────── Categorías ─────────────

type CategoryView = Extract<ScreenView, { type: 'category' }>;

function CategoryIntro({ view }: { view: CategoryView }) {
  const c = view.category;
  return (
    <Stage className="bg-gradient-to-b from-[#1db954]/20 to-transparent">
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
        {MODE_INFO[c.mode].emoji} {MODE_INFO[c.mode].label} · {view.voters} votantes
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

  return (
    <Stage className="gap-10">
      <h1 className="anim-rise text-5xl font-black">
        {view.category.emoji} Los nominados son…
      </h1>
      <div className="flex max-w-7xl flex-wrap justify-center gap-6">
        {view.options.map((o, i) => (
          <div key={o.id} className="anim-pop flex w-52 flex-col items-center gap-3" style={delay(0.5 + i * 0.35)}>
            <OptionVisual option={o} size={150} />
            <span className="text-2xl font-black leading-tight">{o.label}</span>
            {o.nominationCount > 0 && <span className="text-lg text-white/50">🔥 {o.nominationCount}</span>}
          </div>
        ))}
      </div>
      {quote && (
        <p key={tick} className="anim-rise max-w-4xl text-3xl italic text-white/70">
          “{quote.r}” <span className="not-italic text-white/40">— sobre {quote.label}</span>
        </p>
      )}
    </Stage>
  );
}

function Podium({ row, place, at }: { row: ResultRow | undefined; place: 1 | 2 | 3; at: number }) {
  if (!row) return <div className="w-72" />;
  const height = { 1: 'h-72', 2: 'h-52', 3: 'h-40' }[place];
  const size = place === 1 ? 200 : 150;
  return (
    <div className="anim-rise flex w-72 flex-col items-center" style={delay(at)}>
      <OptionVisual option={row.option} size={size} className={place === 1 ? 'anim-glow' : ''} />
      <p className={cn('mt-4 font-black leading-tight', place === 1 ? 'text-5xl' : 'text-3xl')}>{row.option.label}</p>
      <p className="mt-1 text-xl text-white/60">{row.display}</p>
      <div
        className={cn(
          'mt-4 flex w-full items-start justify-center rounded-t-2xl pt-4 text-6xl',
          height,
          place === 1 ? 'bg-party' : 'bg-white/10',
        )}
      >
        {medal(row.rank)}
      </div>
    </div>
  );
}

function Results({ view }: { view: CategoryView }) {
  const [first, second, third, ...rest] = view.results;
  if (view.voters === 0) {
    return (
      <Stage>
        <p className="text-5xl font-black">{view.category.title}</p>
        <p className="mt-6 text-3xl text-white/50">Nadie votó en esta categoría 🙈</p>
      </Stage>
    );
  }
  return (
    <Stage className="justify-end gap-6 pb-0">
      <h1 className="anim-rise absolute top-10 text-4xl font-black text-white/80">
        {view.category.emoji} {view.category.title}
      </h1>
      {first && (
        <p className="anim-pop absolute top-28 text-4xl font-black text-[#1ed760]" style={delay(6)}>
          🎉 ¡{first.option.label}! 🎉
        </p>
      )}
      <div className="flex items-end justify-center gap-6">
        <Podium row={second} place={2} at={3} />
        <Podium row={first} place={1} at={5.5} />
        <Podium row={third} place={3} at={1} />
      </div>
      {rest.length > 0 && (
        <div className="anim-rise absolute bottom-6 left-6 max-w-sm space-y-1 text-left text-lg text-white/50" style={delay(8)}>
          {rest.slice(0, 6).map((r) => (
            <p key={r.option.id}>
              #{r.rank} {r.option.label} · {r.display}
            </p>
          ))}
        </div>
      )}
      {view.comments.length > 0 && (
        <div className="anim-rise absolute bottom-6 right-6 max-w-md space-y-2 text-right" style={delay(9)}>
          {view.comments.slice(0, 3).map((c) => (
            <p key={c.id} className="text-lg text-white/60">
              “{c.body}” <span className="text-white/40">— {c.memberName}</span>
            </p>
          ))}
        </div>
      )}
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
        <div className="anim-rise grid w-full max-w-5xl grid-cols-2 gap-8 rounded-3xl bg-gradient-to-br from-[#1db954]/30 to-purple-700/20 p-10 text-left" style={delay(0.4)}>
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
              <Avatar key={m.id} emoji={m.emoji} color={m.color} name={m.name} size={44} className="anim-pop" />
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
              <p className="text-6xl font-black text-[#1ed760]">{correct.label}</p>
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
                      className={cn('h-full rounded-full', c.id === round.correctChoice ? 'bg-[#1db954]' : 'bg-white/40')}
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
    <Stage className="gap-8" >
      <div className="anim-pop flex items-center gap-6">
        <Avatar emoji={e.emoji} color={e.color} size={140} />
        <div className="text-left">
          <p className="text-2xl uppercase tracking-widest text-white/50">El 2026 de</p>
          <p className="text-7xl font-black">{e.name}</p>
        </div>
      </div>
      {e.minutes != null && (
        <p className="anim-rise text-5xl" style={delay(0.6)}>
          <span className="font-black text-[#1ed760]">{formatNumber(e.minutes)}</span> minutos escuchados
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
          Género del año: <b className="text-[#1ed760]">{e.topGenre}</b>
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

// ───────────── Estadísticas y ranking ─────────────

function StatCard({ label, value, at }: { label: string; value: ReactNode; at: number }) {
  return (
    <div className="anim-pop rounded-3xl bg-white/[0.07] p-8" style={delay(at)}>
      <p className="text-xl uppercase tracking-widest text-white/50">{label}</p>
      <p className="mt-2 text-6xl font-black">{value}</p>
    </div>
  );
}

function PersonList({ title, rows, at }: { title: string; rows: { id: number; name: string; emoji: string; color: string; v: string }[]; at: number }) {
  if (!rows.length) return null;
  return (
    <div className="anim-rise rounded-3xl bg-white/[0.05] p-6 text-left" style={delay(at)}>
      <p className="mb-3 text-xl font-bold uppercase tracking-widest text-white/50">{title}</p>
      {rows.map((r, i) => (
        <div key={r.id} className="flex items-center gap-3 py-1 text-2xl">
          <span>{medal(i + 1)}</span>
          <Avatar emoji={r.emoji} color={r.color} size={40} />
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
      <h1 className="anim-rise text-6xl font-black">📊 Nuestro 2026 en números</h1>
      <div className="grid w-full max-w-6xl grid-cols-4 gap-4">
        <StatCard label="Minutos de música" value={formatNumber(s.totals.minutes)} at={0.3} />
        <StatCard label="Votos" value={formatNumber(s.totals.votes)} at={0.6} />
        <StatCard label="Nominaciones" value={formatNumber(s.totals.nominations)} at={0.9} />
        <StatCard label="Comentarios" value={formatNumber(s.totals.comments)} at={1.2} />
      </div>
      <div className="grid w-full max-w-6xl grid-cols-3 gap-4">
        <PersonList
          title="Más melómanos"
          at={1.8}
          rows={s.topListeners.map((r) => ({ ...r, v: `${formatNumber(r.minutes)} min` }))}
        />
        <PersonList title="Más comentaristas" at={2.4} rows={s.topCommenters.map((r) => ({ ...r, v: `${r.n}` }))} />
        <PersonList title="Más votadores" at={3} rows={s.topVoters.map((r) => ({ ...r, v: `${r.n}` }))} />
      </div>
      {s.topArtists.length > 0 && (
        <p className="anim-rise text-3xl" style={delay(3.6)}>
          Artistas de la familia: <b className="text-[#1ed760]">{s.topArtists.map((a) => a.label).join(' · ')}</b>
        </p>
      )}
    </Stage>
  );
}

function Leaderboard({ view }: { view: Extract<ScreenView, { type: 'leaderboard' }> }) {
  const rows = view.rows.slice(0, 12);
  return (
    <Stage className="gap-8">
      <h1 className="anim-rise text-6xl font-black">🏅 Ranking del juego</h1>
      <div className="w-full max-w-3xl space-y-2">
        {rows.map((r, i) => {
          const rank = 1 + view.rows.filter((x) => x.points > r.points).length;
          return (
            <div
              key={r.id}
              className={cn('anim-rise flex items-center gap-4 rounded-2xl px-6 py-3 text-3xl', rank === 1 ? 'bg-party text-black' : 'bg-white/[0.06]')}
              style={delay(0.2 + (rows.length - i) * 0.25)}
            >
              <span className="w-14 font-black">{medal(rank)}</span>
              <Avatar emoji={r.emoji} color={r.color} size={52} />
              <span className="flex-1 text-left font-bold">{r.name}</span>
              <span className="font-black">{r.points} pts</span>
            </div>
          );
        })}
      </div>
    </Stage>
  );
}
