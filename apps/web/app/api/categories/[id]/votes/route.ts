import { categories, votes } from '@fw/db';
import { ApiError, handler, idParam, notFound, type IdCtx } from '@/lib/api';
import { requireMember } from '@/lib/auth';
import { assertPreParty, submitVotes } from '@/lib/server';

/**
 * Cuerpo según el modo de la categoría:
 *  - vote / ranking: { optionIds: number[] }  (reemplaza todo)
 *  - swipe:          { optionId, value: 0 | 1 }
 *  - rating:         { optionId, value: 1..5 }
 */
export const POST = handler(async (req, ctx: IdCtx) => {
  const me = await requireMember();
  const id = await idParam(ctx);
  const category = await categories.get(id);
  if (!category) notFound('Categoría no encontrada');
  await submitVotes(category, me, await req.json().catch(() => null));
  return { ok: true };
});

/** Borra todos mis votos de la categoría (ej. "volver a empezar" en modo Tinder). */
export const DELETE = handler(async (_req, ctx: IdCtx) => {
  const me = await requireMember();
  const id = await idParam(ctx);
  const category = await categories.get(id);
  if (!category) notFound('Categoría no encontrada');
  if (category.phase === 'revealed') throw new ApiError(400, 'Esta categoría ya se reveló');
  await assertPreParty('Las votaciones');
  await votes.clearMine(id, me.id);
  return { ok: true };
});
