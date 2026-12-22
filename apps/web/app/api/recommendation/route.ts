import { pending, state } from '@fw/db';
import type { Recommendation } from '@fw/shared';
import { handler } from '@/lib/api';
import { requireMember } from '@/lib/auth';

/**
 * Una cosa pendiente al azar para el inicio (se pide aparte para no demorar la carga).
 * Las apuestas solo se recomiendan cuando ya no queda nada más.
 */
export const GET = handler(async (): Promise<{ item: Recommendation | null }> => {
  const me = await requireMember();
  const [s, rows] = await Promise.all([state.get(), pending.forMember(me.id)]);
  if (s.partyUnlocked) return { item: null };

  const toItem = (r: (typeof rows)[number]): Recommendation => {
    switch (r.kind) {
      case 'vote':
        return { kind: 'vote', title: `Vota: ${r.title}`, subtitle: 'Todavía no votas en esta categoría', href: `/c/${r.id}` };
      case 'question':
        return { kind: 'question', title: r.title, subtitle: 'Te falta este dato en “Yo del 2026”', href: `/yo#q-${r.id}` };
      case 'music':
        return { kind: 'music', title: 'Carga tu música del año', subtitle: 'Tu top de artistas y canciones', href: '/yo#musica' };
      case 'photo':
        return { kind: 'photo', title: 'Sube una foto tuya', subtitle: 'Sale en las categorías y en la fiesta', href: '/yo#fotos' };
      case 'bet':
        return { kind: 'bet', title: `Apuesta: ${r.title}`, subtitle: '¿Quién crees que gana? Si aciertas, +1 punto', href: `/c/${r.id}` };
    }
  };

  const main = rows.filter((r) => r.kind !== 'bet');
  const pool = main.length ? main : rows;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  return { item: pick ? toItem(pick) : null };
});
