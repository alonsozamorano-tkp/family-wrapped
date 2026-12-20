import { comments } from '@fw/db';
import { ApiError, handler, idParam, notFound, type IdCtx } from '@/lib/api';
import { getSessionMember, isAdmin } from '@/lib/auth';

/** Borra un comentario: su autor o el admin. */
export const DELETE = handler(async (_req, ctx: IdCtx) => {
  const id = await idParam(ctx);
  const c = await comments.get(id);
  if (!c) notFound('Comentario no encontrado');
  const [me, admin] = await Promise.all([getSessionMember(), isAdmin()]);
  if (!admin && me?.id !== c.memberId) throw new ApiError(403, 'Solo puedes borrar tus comentarios');
  await comments.remove(id);
  return { ok: true };
});
