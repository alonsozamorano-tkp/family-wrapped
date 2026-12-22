import { categories, state } from '@fw/db';
import { handler } from '@/lib/api';
import { requireMember } from '@/lib/auth';

/** Categorías con mi avance (votos, nominaciones, apuesta). */
export const GET = handler(async () => {
  const me = await requireMember();
  const [s, cats] = await Promise.all([state.get(), categories.listForMember(me.id)]);
  return { categories: cats, betsLocked: s.partyUnlocked, partyUnlocked: s.partyUnlocked };
});
