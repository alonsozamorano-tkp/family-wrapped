import { bets, categories, optionReactions, options, seen, state, votes } from '@fw/db';
import type { CategoryDetail } from '@fw/shared';
import { handler, idParam, notFound, type IdCtx } from '@/lib/api';
import { requireMember } from '@/lib/auth';
import { canSeeReveals, hideReveals } from '@/lib/testMode';
import { categoryResults } from '@/lib/server';

export const GET = handler(async (_req, ctx: IdCtx): Promise<CategoryDetail> => {
  const me = await requireMember();
  const id = await idParam(ctx);
  const found = await categories.get(id);
  if (!found) notFound('Categoría no encontrada');
  // Durante una prueba, solo los testers ven lo revelado.
  const category = hideReveals([found!], await canSeeReveals(me.id), 'voting')[0]!;

  const [myVotes, myNominations, myBet, s, prevSeen, reactions] = await Promise.all([
    votes.mine(id, me.id),
    options.myNominations(id, me.id),
    bets.getMine(me.id, 'category', id),
    state.get(),
    seen.touch(me.id, `cat:${id}`),
    optionReactions.forCategory(id, me.id),
  ]);
  // Lo que otros nominaron desde su última visita (para el aviso "opciones nuevas")
  const newOptionIds = await seen.newOptionIds(id, me.id, prevSeen);
  const betInfo = { myBet, betsLocked: s.partyUnlocked, newOptionIds, reactions };

  // Los resultados solo salen del servidor cuando la categoría está revelada.
  if (category.phase === 'revealed') {
    const r = await categoryResults(category);
    return { me, category, options: r.options, myVotes, myNominations, results: r.results, voters: r.voters, ...betInfo };
  }
  return { me, category, options: await options.list(id), myVotes, myNominations, results: null, voters: null, ...betInfo };
});
