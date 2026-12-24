'use client';

import type { ClauditoGame } from '@fw/shared';

/** Anuncio antes de cada juego: "JUEGO CLAUDITO", qué tipo de juego se viene y la "Claude foto" del admin. */

const GAMES: Record<ClauditoGame, { icon: string; name: string; how: string; color: string }> = {
  guess_who: {
    icon: '🕵️',
    name: 'Adivina quién es',
    how: 'Irán saliendo pistas, de la más difícil a la más fácil. ¡Mientras antes adivines, más puntos!',
    color: '#F037A5',
  },
  conclusion: {
    icon: '🧠',
    name: 'Claude concluye',
    how: 'Claude cruzó todo lo que respondieron y sacó una conclusión. ¿Adivinas cuál?',
    color: '#4100F5',
  },
  number: {
    icon: '🔢',
    name: 'Claude concluye: el número',
    how: 'Claude calculó un número con los datos de la familia. Gana el que más se acerque.',
    color: '#2D46B9',
  },
  who_said: {
    icon: '🗣️',
    name: '¿Quién dijo esto?',
    how: 'Una respuesta real que alguien dio en la app. ¿De quién es?',
    color: '#FF6437',
  },
  most_likely: {
    icon: '🤔',
    name: '¿Quién es más probable que…?',
    how: 'Claude ya decidió quién según los datos. ¿Piensas igual que él?',
    color: '#1ED760',
  },
};

export function ClauditoScreen({ game, photo }: { game: ClauditoGame; photo: string | null }) {
  const g = GAMES[game] ?? GAMES.conclusion;
  return (
    <div
      className="relative flex h-dvh flex-col items-center justify-center gap-8 overflow-hidden p-10 text-center"
      style={{ background: `radial-gradient(circle at 50% 40%, ${g.color}55, #000 70%)` }}
    >
      <div className="fw-starfield pointer-events-none absolute inset-0 opacity-50" />
      {/* Rayos girando detrás */}
      <div
        className="pointer-events-none absolute left-1/2 top-[42%] h-[180vmax] w-[180vmax] -translate-x-1/2 -translate-y-1/2 animate-[spin_24s_linear_infinite] opacity-25"
        style={{ background: `repeating-conic-gradient(${g.color} 0deg 10deg, transparent 10deg 24deg)` }}
      />

      <div className="z-10 flex items-center gap-10">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="Claude" className="fw-ach-crown h-[38vh] max-w-[34vw] rounded-[32px] border-8 border-white object-cover shadow-[0_0_80px_rgba(255,255,255,0.35)]" />
        ) : (
          <span className="fw-ach-crown text-[14rem] leading-none">🤖</span>
        )}
        <div className="flex flex-col items-start text-left">
          <h1 className="anim-pop text-[8.5rem] font-black uppercase leading-[0.9] tracking-tight drop-shadow-[0_8px_0_rgba(0,0,0,0.5)]">
            Juego
            <br />
            <span className="fw-gold">Claudito</span>
          </h1>
        </div>
      </div>

      <div className="anim-rise z-10 flex max-w-5xl items-center gap-6 rounded-[32px] border-4 bg-black/60 px-10 py-6 shadow-2xl" style={{ borderColor: g.color, animationDelay: '0.9s' }}>
        <span className="fw-ach-game text-8xl leading-none" style={{ ['--d' as string]: '1.1s' }}>
          {g.icon}
        </span>
        <div className="text-left">
          <p className="text-xl font-extrabold uppercase tracking-[0.3em] text-white/60">Se viene…</p>
          <p className="text-6xl font-black leading-tight">{g.name}</p>
          <p className="mt-2 text-2xl font-semibold text-white/75">{g.how}</p>
        </div>
      </div>

      <p className="anim-rise z-10 text-2xl font-bold text-white/60" style={{ animationDelay: '1.8s' }}>
        📱 Tengan el celular a mano
      </p>
    </div>
  );
}
