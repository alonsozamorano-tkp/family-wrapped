import { defaultPhotos, members, state } from '@fw/db';
import type { HomeData } from '@fw/shared';
import { handler } from '@/lib/api';
import { requireMember } from '@/lib/auth';

/** Inicio: liviano a propósito. La recomendación se pide aparte (/api/recommendation). */
export const GET = handler(async (): Promise<HomeData> => {
  const me = await requireMember();
  const [s, completion, family, numbers, mine] = await Promise.all([
    state.get(),
    members.completion(me.id),
    defaultPhotos.urls('family'),
    defaultPhotos.urls('numbers'),
    members.photoUrls(me.id),
  ]);
  return {
    me,
    party: { unlocked: s.partyUnlocked, partyAt: s.partyAt },
    completion,
    betsLocked: s.partyUnlocked,
    covers: { family, numbers, mine },
  };
});
