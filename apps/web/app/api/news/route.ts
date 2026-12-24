import { seen, state } from '@fw/db';
import type { NewsData } from '@fw/shared';
import { handler } from '@/lib/api';
import { requireMember } from '@/lib/auth';

/** Panel "Novedades": premios que no has abierto, premios con opciones nuevas y momentos nuevos. */
export const GET = handler(async (): Promise<NewsData> => {
  const me = await requireMember();
  const s = await state.get();
  if (s.partyUnlocked) return { categories: [], timeline: 0 };
  return seen.news(me.id);
});
