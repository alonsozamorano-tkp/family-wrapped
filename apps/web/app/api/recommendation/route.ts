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
 * "Te recomendamos por hacer": un dato que falte del perfil + 2 categorías, al azar.
 * Cada categoría va en una sola tarjeta con lo que falte (votar, apostar o ambas). Se pide aparte para no demorar el inicio.
 */
export const GET = handler(async (): Promise<{ items: Recommendation[] }> => {
  const me = await requireMember();
  const [s, rows] = await Promise.all([state.get(), pending.forMember(me.id)]);
  if (s.partyUnlocked) return { items: [] };

  const data = rows.filter((r) => r.kind === 'question' || r.kind === 'music' || r.kind === 'photo');

  // Una tarjeta por categoría, con lo que falte en ella (votar, apostar o ambas)
  const byCat = new Map<number, { row: PendingRow; vote: boolean; bet: boolean }>();
  for (const r of rows) {
    if (r.kind !== 'vote' && r.kind !== 'bet') continue;
    const cur = byCat.get(r.id) ?? { row: r, vote: false, bet: false };
    if (r.kind === 'vote') cur.vote = true;
    else cur.bet = true;
    if (!cur.row.cover && r.cover) cur.row = { ...cur.row, cover: r.cover };
    byCat.set(r.id, cur);
  }
  const cats = [...byCat.values()];
  // Primero las que falta votar; si no alcanzan, las que solo falta apostar
  const pickedCats = [...pickRandom(cats.filter((c) => c.vote), 2)];
  if (pickedCats.length < 2) pickedCats.push(...pickRandom(cats.filter((c) => !c.vote), 2 - pickedCats.length));
  const chosenData = pickRandom(data, 1);
  if (chosenData.length + pickedCats.length < 3) {
    const left = cats.filter((c) => !pickedCats.includes(c));
    pickedCats.push(...pickRandom(left, 3 - chosenData.length - pickedCats.length));
  }

  const catItems = pickedCats.map(({ row, vote, bet }): Recommendation => {
    const actions = [...(vote ? (['vote'] as const) : []), ...(bet ? (['bet'] as const) : [])];
    const subtitle = vote && bet ? 'Vota y apuesta quién gana' : vote ? 'Vota en esta categoría' : `Apuesta quién gana (+${POINTS.bet} puntos si aciertas)`;
    return { kind: vote ? 'vote' : 'bet', title: row.title, subtitle, href: `/c/${row.id}`, categoryId: row.id, coverUrl: row.cover, actions };
  });
  return { items: [...chosenData.map(toItem), ...catItems] };
});
