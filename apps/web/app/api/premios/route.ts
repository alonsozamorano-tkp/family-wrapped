import { categories, state } from '@fw/db';
import { handler } from '@/lib/api';
import { requireMember } from '@/lib/auth';
import { canSeeReveals, hideReveals } from '@/lib/testMode';

/** Categorías con mi avance (votos, nominaciones, apuesta). */
export const GET = handler(async () => {
  const me = await requireMember();
  const [s, cats] = await Promise.all([state.get(), categories.listForMember(me.id)]);
  const visible = hideReveals(cats, await canSeeReveals(me.id), 'voting');
  return { categories: visible, betsLocked: s.partyUnlocked, partyUnlocked: s.partyUnlocked };
});
