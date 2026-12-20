import { categories, options, votes } from '@fw/db';
import type { CategoryDetail } from '@fw/shared';
import { handler, idParam, notFound, type IdCtx } from '@/lib/api';
import { requireMember } from '@/lib/auth';
import { categoryResults } from '@/lib/server';

export const GET = handler(async (_req, ctx: IdCtx): Promise<CategoryDetail> => {
  const me = await requireMember();
  const id = await idParam(ctx);
  const category = await categories.get(id);
  if (!category || category.phase === 'draft') notFound('Categoría no encontrada');

  const [myVotes, myNominations] = await Promise.all([votes.mine(id, me.id), options.myNominations(id, me.id)]);

  // Los resultados solo salen del servidor cuando la categoría está revelada.
  if (category.phase === 'revealed') {
    const r = await categoryResults(category);
    return { me, category, options: r.options, myVotes, myNominations, results: r.results, voters: r.voters };
  }
  return { me, category, options: await options.list(id), myVotes, myNominations, results: null, voters: null };
});
