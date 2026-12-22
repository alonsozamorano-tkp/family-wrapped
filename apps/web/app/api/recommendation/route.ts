import { pending, state, type PendingRow } from '@fw/db';
import { POINTS, type Recommendation } from '@fw/shared';
import { handler } from '@/lib/api';
import { requireMember } from '@/lib/auth';

const pickRandom = <T,>(list: T[], n: number) => {
  const copy = [...list];
  const out: T[] = [];
  while (copy.length && out.length < n) out.push(copy.splice(Math.floor(Math.random() * copy.length), 1)[0]!);
  return out;
};

function toItem(r: PendingRow): Recommendation {
  switch (r.kind) {
    case 'vote':
      return { kind: 'vote', title: r.title, subtitle: 'Vota en esta categoría', href: `/c/${r.id}`, categoryId: r.id, coverUrl: r.cover };
    case 'question':
      return r.extra === 'basic'
        ? { kind: 'question', title: r.title, subtitle: 'Te falta este dato en “Yo”', href: `/yo#q-${r.id}` }
        : { kind: 'question', title: r.title, subtitle: 'Te falta en “Mis números del 2026”', href: `/numeros?q=${r.id}` };
    case 'music':
      return { kind: 'music', title: 'Carga tu música del año', subtitle: 'Tu top de artistas y canciones', href: '/yo#musica' };
    case 'photo':
      return { kind: 'photo', title: 'Sube una foto tuya', subtitle: 'Sale en las categorías y en la fiesta', href: '/yo#fotos' };
    case 'bet':
      return { kind: 'bet', title: r.title, subtitle: `Apuesta quién gana (+${POINTS.bet} puntos si aciertas)`, href: `/c/${r.id}`, categoryId: r.id, coverUrl: r.cover };
  }
}

/**
 * "Te recomendamos por hacer": un dato que falte del perfil + 2 categorías para votar, al azar.
 * Si no queda de alguno, se completa con apuestas. Se pide aparte para no demorar el inicio.
 */
export const GET = handler(async (): Promise<{ items: Recommendation[] }> => {
  const me = await requireMember();
  const [s, rows] = await Promise.all([state.get(), pending.forMember(me.id)]);
  if (s.partyUnlocked) return { items: [] };

  const data = rows.filter((r) => r.kind === 'question' || r.kind === 'music' || r.kind === 'photo');
  const votes = rows.filter((r) => r.kind === 'vote');
  const bets = rows.filter((r) => r.kind === 'bet');

  const chosen = [...pickRandom(data, 1), ...pickRandom(votes, 2)];
  if (chosen.length < 3) chosen.push(...pickRandom(bets, 3 - chosen.length));
  return { items: chosen.map(toItem) };
});
