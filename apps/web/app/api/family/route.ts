import { bets, categories, members, options, state, votes } from '@fw/db';
import type { FamilyDeckData } from '@fw/shared';
import { handler } from '@/lib/api';
import { requireMember } from '@/lib/auth';
import { canSeeReveals, hideReveals } from '@/lib/testMode';

/** Mazo "¿Quién es más probable que…?": todas las preguntas con mi voto y mi apuesta. */
export const GET = handler(async (): Promise<FamilyDeckData> => {
  const me = await requireMember();
  const [cats, map, myVotes, myBets, people, s] = await Promise.all([
    categories.listBySection('family'),
    options.familyOptionMap(),
    votes.myFamilyVotes(me.id),
    bets.mine(me.id),
    members.listPublic(),
    state.get(),
  ]);
  return {
    me,
    members: people,
    betsLocked: s.partyUnlocked,
    items: hideReveals(cats, await canSeeReveals(me.id), 'voting')
      .filter((c) => c.phase !== 'draft')
      .map((c) => {
        const optionByMember: Record<string, number> = {};
        for (const o of map) if (o.categoryId === c.id) optionByMember[o.memberId] = o.id;
        return {
          category: c,
          optionByMember,
          myVote: myVotes.find((v) => v.categoryId === c.id)?.optionId ?? null,
          myBet: myBets.find((b) => b.targetKind === 'category' && b.targetId === c.id)?.choice ?? null,
        };
      }),
  };
});
