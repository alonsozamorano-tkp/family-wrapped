import { timeline } from '@fw/db';
import { handler, idParam, notFound, type IdCtx } from '@/lib/api';
import { requireMember } from '@/lib/auth';

/** Dar o quitar like. */
export const POST = handler(async (_req, ctx: IdCtx) => {
  const me = await requireMember();
  const id = await idParam(ctx);
  if (!(await timeline.get(id))) notFound('Ese evento ya no existe');
  return { liked: await timeline.toggleLike(id, me.id) };
});
