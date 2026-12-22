'use client';

import type { AchievementView } from '@fw/shared';
import { Avatar } from '../Avatar';

/**
 * Tele: "¡Logro desbloqueado!" en grande, encima del resultado.
 * Si hay varios, se muestran de a uno (cada `each` segundos) desde `from`.
 */
export function AchievementToast({ list, t, from, each = 5.5 }: { list: AchievementView[]; t: number; from: number; each?: number }) {
  if (!list.length || t < from) return null;
  const i = Math.floor((t - from) / each);
  const a = list[i];
  if (!a) return null;
  return (
    <div key={a.key} className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="anim-pop fw-anim-border-todo rounded-[32px] p-[4px]">
        <div className="flex min-w-[620px] flex-col items-center gap-4 rounded-[28px] bg-black px-14 py-10 text-center">
          <p className="text-xl font-extrabold uppercase tracking-[0.35em] text-[#CDF564]">¡Logro desbloqueado!</p>
          <span className="anim-glow flex h-28 w-28 items-center justify-center rounded-full bg-[#F5C542] text-6xl font-black text-black">{a.icon}</span>
          <p className="fw-gold text-6xl font-black leading-tight">{a.title}</p>
          <p className="text-2xl text-white/70">{a.description}</p>
          <div className="mt-2 flex flex-wrap justify-center gap-6">
            {a.members.map((m) => (
              <div key={m.id} className="anim-rise flex flex-col items-center gap-2" style={{ animationDelay: '0.4s' }}>
                <Avatar emoji={m.emoji} color={m.color} photo={m.photoUrl} size={96} />
                <span className="text-2xl font-black">{m.name}</span>
              </div>
            ))}
          </div>
          <p className="text-base text-white/40">Solo lo consigue el primero</p>
        </div>
      </div>
    </div>
  );
}
