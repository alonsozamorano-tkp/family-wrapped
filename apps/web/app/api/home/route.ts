import { defaultPhotos, members, state } from '@fw/db';
import type { HomeData } from '@fw/shared';
import { handler } from '@/lib/api';
import { requireMember } from '@/lib/auth';
import { isTester } from '@/lib/testMode';

/** Inicio: liviano a propósito. La recomendación se pide aparte (/api/recommendation). */
export const GET = handler(async (): Promise<HomeData> => {
  const me = await requireMember();
  const [s, completion, family, numbers, mine, timelinePhotos] = await Promise.all([
    state.get(),
    members.completion(me.id),
    defaultPhotos.urls('family'),
    defaultPhotos.urls('numbers'),
    members.photoUrls(me.id),
    defaultPhotos.urls('timeline'),
  ]);
  return {
    me,
    // En modo prueba, la fiesta se ve abierta solo para los testers.
    party: { unlocked: s.partyUnlocked || (await isTester(me.id)), partyAt: s.partyAt },
    completion,
    betsLocked: s.partyUnlocked,
    covers: { family, numbers, mine, timeline: timelinePhotos },
  };
});
