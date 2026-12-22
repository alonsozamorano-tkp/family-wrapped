'use client';

import { useEffect, useState } from 'react';
import type { AchievementView } from '@fw/shared';
import { Avatar } from '../Avatar';

/** Copa de trofeo (estilo consola). */
function TrophyIcon({ className = 'h-16 w-16' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d="M7 3h10v3a5 5 0 0 1-10 0V3Z" fill="#F5C542" />
      <path d="M7 4H4v1.5A3.5 3.5 0 0 0 7.5 9M17 4h3v1.5A3.5 3.5 0 0 1 16.5 9" fill="none" stroke="#F5C542" strokeWidth="1.6" />
      <path d="M10.5 11h3v3.5h-3z" fill="#C9962B" />
      <path d="M8 15h8l1 3H7l1-3Z" fill="#F5C542" />
      <path d="M6 18h12v2.5H6z" fill="#C9962B" />
      <path d="M9 4.5h1.5v3.2A2.5 2.5 0 0 1 9 5.5Z" fill="#FFF3C4" opacity="0.7" />
    </svg>
  );
}

const EACH = 7; // segundos por trofeo

/**
 * Tele: "TROFEO COMPLETADO", como en la consola. Si se ganaron varios, se muestran de a uno.
 * Cada trofeo se muestra una sola vez en toda la fiesta (el servidor los marca como mostrados).
 */
export function TrophyScreen({ list }: { list: AchievementView[] }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const i = setInterval(() => setT((Date.now() - start) / 1000), 200);
    return () => clearInterval(i);
  }, []);
  const i = Math.min(list.length - 1, Math.floor(t / EACH));
  const a = list[i];
  if (!a) return null;

  return (
    <div className="relative flex h-dvh flex-col items-center justify-center gap-10 overflow-hidden bg-gradient-to-b from-[#0b1430] via-black to-black p-10 text-center">
      <div className="fw-starfield pointer-events-none absolute inset-0 opacity-30" />

      {/* Aviso tipo consola: entra desde arriba */}
      <div key={`${a.key}-banner`} className="anim-rise z-10 flex items-center gap-5 rounded-[20px] border border-white/15 bg-[#14182b]/95 px-7 py-4 shadow-[0_20px_60px_rgba(0,0,0,0.6)]">
        <span className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-b from-[#2a2f4a] to-[#14182b] ring-2 ring-[#F5C542]/70">
          <TrophyIcon className="h-12 w-12" />
        </span>
        <div className="text-left">
          <p className="text-lg font-extrabold uppercase tracking-[0.35em] text-white/60">Trofeo completado</p>
          <p className="text-4xl font-black">{a.title}</p>
        </div>
      </div>

      <div key={`${a.key}-body`} className="anim-pop z-10 flex flex-col items-center gap-6" style={{ animationDelay: '0.5s' }}>
        <span className="anim-glow flex h-40 w-40 items-center justify-center rounded-full bg-[#F5C542] text-8xl text-black">{a.icon}</span>
        <p className="fw-gold text-7xl font-black leading-tight">{a.title}</p>
        <p className="text-3xl text-white/70">{a.description}</p>
        <div className="mt-2 flex flex-wrap justify-center gap-8">
          {a.members.map((m, k) => (
            <div key={m.id} className="anim-rise flex flex-col items-center gap-2" style={{ animationDelay: `${1 + k * 0.2}s` }}>
              <Avatar emoji={m.emoji} color={m.color} photo={m.photoUrl} size={120} />
              <span className="text-3xl font-black">{m.name}</span>
            </div>
          ))}
        </div>
      </div>

      {list.length > 1 && (
        <p className="z-10 text-lg font-bold text-white/40">
          Trofeo {i + 1} de {list.length}
        </p>
      )}
    </div>
  );
}
