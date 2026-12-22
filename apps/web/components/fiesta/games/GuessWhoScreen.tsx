'use client';

import { POINTS, type GuessWhoTv } from '@fw/shared';
import { Avatar } from '../../Avatar';
import { cn } from '../../ui';

/** Tele: "Adivina quién es". Pistas que van apareciendo y, al final, quién era y quién adivinó. */
export function GuessWhoScreen({ game }: { game: GuessWhoTv }) {
  const done = game.status === 'finished';
  const hidden = Math.max(0, game.totalClues - game.clues.length);

  return (
    <div className="relative flex min-h-dvh flex-col items-center gap-8 p-10 text-center">
      <h1 className="anim-rise mt-2 text-6xl font-black tracking-tight">
        <span className="fw-label rounded-[18px] px-6 py-3">ADIVINA QUIÉN ES</span>
      </h1>

      <div className="grid w-full max-w-7xl flex-1 gap-8 lg:grid-cols-[1fr_380px]">
        {/* Pistas */}
        <ol className="space-y-3 text-left">
          {game.clues.map((c, i) => (
            <li
              key={i}
              className={cn(
                'anim-rise flex items-center gap-5 rounded-[22px] p-5 text-3xl font-black',
                `fw-bgmove fw-g${i % 4}`,
                i === game.clues.length - 1 && !done && 'ring-4 ring-[#CDF564]',
              )}
            >
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[14px] bg-black text-2xl">{i + 1}</span>
              <span className="leading-tight">{c}</span>
            </li>
          ))}
          {!done &&
            Array.from({ length: hidden }, (_, i) => (
              <li key={`h${i}`} className="flex items-center gap-5 rounded-[22px] border-2 border-dashed border-white/15 p-5 text-3xl font-black text-white/20">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[14px] bg-white/5 text-2xl">{game.clues.length + i + 1}</span>
                ?
              </li>
            ))}
        </ol>

        {/* Lado derecho: intentos o resultado */}
        <aside className="flex flex-col items-center justify-center gap-6">
          {done ? (
            <>
              {game.target && (
                <div className="anim-pop flex flex-col items-center gap-4">
                  <p className="text-2xl font-bold text-white/60">Era…</p>
                  <Avatar emoji={game.target.emoji} color={game.target.color} photo={game.target.photoUrl} size={220} className="anim-glow" />
                  <p className="text-6xl font-black">{game.target.name}</p>
                </div>
              )}
              {game.winner ? (
                <div className="anim-rise flex items-center gap-4 rounded-[22px] bg-[#1ED760] px-6 py-4 text-black" style={{ animationDelay: '0.8s' }}>
                  <Avatar emoji={game.winner.emoji} color={game.winner.color} photo={game.winner.photoUrl} size={64} />
                  <div className="text-left">
                    <p className="text-lg font-bold">¡Adivinó{game.winnerClue ? ` con ${game.winnerClue} pista${game.winnerClue === 1 ? '' : 's'}` : ''}!</p>
                    <p className="text-3xl font-black">{game.winner.name} +{POINTS.guessWho}</p>
                  </div>
                </div>
              ) : (
                <p className="text-3xl font-black text-white/60">Nadie adivinó</p>
              )}
            </>
          ) : (
            <>
              <p className="text-2xl font-bold text-white/70">
                Responde en tu celular.
                <br />
                <span className="text-[#CDF564]">¡Un solo intento!</span>
              </p>
              <p className="text-7xl font-black tabular-nums">
                {game.failed.length}
                <span className="text-3xl text-white/40"> / {game.eligible}</span>
              </p>
              <p className="text-lg text-white/50">ya intentaron (y fallaron)</p>
              <div className="flex max-w-sm flex-wrap justify-center gap-2">
                {game.failed.map((m) => (
                  <span key={m.id} className="anim-pop opacity-60 grayscale">
                    <Avatar emoji={m.emoji} color={m.color} photo={m.photoUrl} name={m.name} size={56} />
                  </span>
                ))}
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
