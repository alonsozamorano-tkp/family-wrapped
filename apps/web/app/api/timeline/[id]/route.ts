import { timeline } from '@fw/db';
import { isOwnImageUrl, timelineEventSchema } from '@fw/shared';
import { ApiError, handler, idParam, notFound, readBody, type IdCtx } from '@/lib/api';
import { isAdmin, requireMember } from '@/lib/auth';
import { eventsFor, toComment } from '@/lib/timeline';

/** Un evento con sus comentarios (para verlo de cerca). */
export const GET = handler(async (_req, ctx: IdCtx) => {
  const me = await requireMember();
  const id = await idParam(ctx);
  const event = (await eventsFor(me.id)).find((e) => e.id === id);
  if (!event) notFound('Ese evento ya no existe');
  return { event, comments: (await timeline.comments(id)).map((c) => toComment(c, me.id)) };
});

async function canEdit(id: number, meId: number) {
  const e = await timeline.get(id);
  if (!e) notFound('Ese evento ya no existe');
  if (e!.memberId !== meId && !(await isAdmin())) throw new ApiError(403, 'Solo quien lo creó puede cambiarlo');
}

export const PATCH = handler(async (req, ctx: IdCtx) => {
  const me = await requireMember();
  const id = await idParam(ctx);
  await canEdit(id, me.id);
  const b = await readBody(req, timelineEventSchema);
  if (!isOwnImageUrl(b.photoUrl)) throw new ApiError(400, 'Sube la foto desde la app');
  await timeline.update(id, b);
  return { ok: true };
});

export const DELETE = handler(async (_req, ctx: IdCtx) => {
  const me = await requireMember();
  const id = await idParam(ctx);
  await canEdit(id, me.id);
  await timeline.remove(id);
  return { ok: true };
});
