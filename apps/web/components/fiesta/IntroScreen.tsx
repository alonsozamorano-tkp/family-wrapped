'use client';

import type { ReactNode } from 'react';
import { POINTS } from '@fw/shared';
import { APP_NAME } from '@/lib/config';
import { cn } from '../ui';
import { Confetti } from './FinalShow';

/** Fotos de la familia flotando alrededor (decoración de las primeras diapositivas). */
function PhotoCloud({ photos }: { photos: string[] }) {
  if (!photos.length) return null;
  const spots = [
    { l: '3%', t: '8%', r: -8 },
    { l: '80%', t: '6%', r: 7 },
    { l: '6%', t: '62%', r: 6 },
    { l: '82%', t: '60%', r: -6 },
    { l: '40%', t: '78%', r: 3 },
    { l: '62%', t: '3%', r: -4 },
  ];
  return (
    <div className="pointer-events-none absolute inset-0">
      {spots.map((s, i) => {
        const src = photos[i % photos.length]!;
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={i}
            src={src}
            alt=""
            className="anim-pop anim-float absolute h-40 w-40 rounded-[22px] border-4 border-white/90 object-cover opacity-80 shadow-2xl"
            style={{ left: s.l, top: s.t, transform: `rotate(${s.r}deg)`, animationDelay: `${0.3 + i * 0.2}s` }}
          />
        );
      })}
    </div>
  );
}

function IconCard({ icon, title, text, g, at }: { icon: string; title: string; text: string; g: string; at: number }) {
  return (
    <div className="anim-rise flex w-80 flex-col items-center gap-4 rounded-[26px] bg-white/[0.06] p-7 text-center" style={{ animationDelay: `${at}s` }}>
      <span className={cn('fw-bgmove flex h-24 w-24 items-center justify-center rounded-full text-5xl', g)}>{icon}</span>
      <p className="text-3xl font-black">{title}</p>
      <p className="text-xl text-white/70">{text}</p>
    </div>
  );
}

function Row({ icon, text, at, right }: { icon: string; text: ReactNode; at: number; right?: ReactNode }) {
  return (
    <div className="anim-rise flex items-center gap-5 rounded-[20px] bg-white/[0.06] px-6 py-4 text-left" style={{ animationDelay: `${at}s` }}>
      <span className="text-4xl">{icon}</span>
      <span className="flex-1 text-2xl font-bold">{text}</span>
      {right}
    </div>
  );
}

/** Tele: presentación de la fiesta, antes de la primera categoría. */
export function IntroScreen({ slide, photos }: { slide: number; photos: string[] }) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center gap-10 overflow-hidden p-12 text-center">
      {slide === 0 && (
        <>
          <PhotoCloud photos={photos} />
          <p className="anim-rise z-10 text-4xl font-bold text-white/80">¡Bienvenidos a todos a la gran</p>
          <h1 className="anim-pop fw-title z-10 max-w-[90vw] text-8xl font-black leading-tight tracking-tight" style={{ animationDelay: '0.5s' }}>
            {APP_NAME}!
          </h1>
          <p className="anim-rise z-10 text-6xl" style={{ animationDelay: '1.2s' }}>
            🎄 ✨ 🎁
          </p>
        </>
      )}

      {slide === 1 && (
        <>
          <PhotoCloud photos={[...photos].reverse()} />
          <span className="anim-pop z-10 text-8xl">🎄</span>
          <h1 className="anim-rise z-10 max-w-5xl text-6xl font-black leading-tight">Fue un año difícil…</h1>
          <p className="anim-rise z-10 max-w-5xl text-4xl font-bold leading-snug text-white/85" style={{ animationDelay: '1.2s' }}>
            pero <span className="fw-title">juntos</span> hemos sobrevivido para vivir una nueva Navidad <span className="fw-title">juntos</span>.
          </p>
        </>
      )}

      {slide === 2 && (
        <>
          <h1 className="anim-pop text-7xl font-black">¿Cómo funciona esta noche?</h1>
          <div className="flex flex-wrap justify-center gap-6">
            <IconCard icon="🏆" title="Premios" text="Se revelan las categorías que votaron durante el año" g="fw-g1" at={0.4} />
            <IconCard icon="📊" title="Mis números" text="Los datos del 2026 de cada uno, en grande" g="fw-g2" at={0.8} />
            <IconCard icon="🎲" title="Juegos" text="Adivina quién es y sorpresas de Claude entre premio y premio" g="fw-g0" at={1.2} />
          </div>
        </>
      )}

      {slide === 3 && (
        <>
          <h1 className="anim-pop text-7xl font-black">Así se ganan puntos</h1>
          <div className="grid w-full max-w-5xl gap-3">
            {(
              [
                ['🏆', 'Ganar una categoría', POINTS.win],
                ['🎟️', 'Acertar una apuesta', POINTS.bet],
                ['🕵️', 'Ganar “Adivina quién es”', POINTS.guessWho],
                ['✨', 'Acertar una sorpresa de Claude', POINTS.surprise],
                ['🎖️', 'Conseguir un trofeo secreto', POINTS.trophy],
                ['📣', 'Haber nominado al ganador', POINTS.nominationWon],
                ['🗳️', 'Votar por el ganador', POINTS.voteWithWinner],
              ] as const
            ).map(([icon, text, pts], i) => (
              <Row key={text} icon={icon} text={text} at={0.3 + i * 0.25} right={<span className="text-3xl font-black text-[#1ED760]">+{pts}</span>} />
            ))}
          </div>
        </>
      )}

      {slide === 4 && (
        <>
          <h1 className="anim-pop text-7xl font-black">Tu celular es tu control</h1>
          <div className="grid w-full max-w-5xl gap-3">
            <Row icon="📱" text="Deja la app abierta en Modo Fiesta toda la noche" at={0.3} />
            <Row icon="☝️" text="En los juegos tienes un solo intento: piénsalo bien" at={0.7} />
            <Row icon="🎖️" text="Hay trofeos secretos… se desbloquean solos" at={1.1} />
            <Row icon="🤫" text="Nada de soplar respuestas" at={1.5} />
            <Row icon="👑" text="Al final, se corona al gran ganador de la noche" at={1.9} />
          </div>
        </>
      )}

      {slide === 5 && (
        <>
          <Confetti />
          <span className="anim-pop z-10 text-9xl">🎉</span>
          <h1 className="anim-pop fw-title z-10 text-9xl font-black leading-tight" style={{ animationDelay: '0.4s' }}>
            ¡Que empiece la fiesta!
          </h1>
        </>
      )}
    </div>
  );
}
