import { categories, music, state } from '@fw/db';
import type { HomeData } from '@fw/shared';
import { handler } from '@/lib/api';
import { requireMember } from '@/lib/auth';

export const GET = handler(async (): Promise<HomeData> => {
  const me = await requireMember();
  const [s, cats, entry] = await Promise.all([state.get(), categories.listForMember(me.id), music.get(me.id)]);
  return {
    me,
    party: { unlocked: s.partyUnlocked, partyAt: s.partyAt },
    categories: cats,
    musicDone: !!entry && (entry.minutes != null || entry.topArtists.length > 0),
  };
});
