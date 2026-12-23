import { timeline } from '@fw/db';
import { isOwnImageUrl, timelineEventSchema } from '@fw/shared';
import { z } from 'zod';
import { ApiError, handler, readBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { eventsFor, toComment } from '@/lib/timeline';

/** Admin: todos los eventos y comentarios de la línea del año. */
export const GET = handler(async () => {
  await requireAdmin();
  const [events, comments] = await Promise.all([eventsFor(null), timeline.allComments()]);
  return { events, comments: comments.map((c) => ({ ...toComment(c, null), eventId: c.eventId })) };
});

const patchSchema = timelineEventSchema.extend({ id: z.number().int().positive() });

export const PATCH = handler(async (req) => {
  await requireAdmin();
  const b = await readBody(req, patchSchema);
  if (!isOwnImageUrl(b.photoUrl)) throw new ApiError(400, 'Foto inválida');
  await timeline.update(b.id, b);
  return { ok: true };
});

/** ?id= borra un evento; ?commentId= borra un comentario. */
export const DELETE = handler(async (req) => {
  await requireAdmin();
  const q = new URL(req.url).searchParams;
  if (q.get('commentId')) await timeline.removeComment(Number(q.get('commentId')));
  else if (q.get('id')) await timeline.remove(Number(q.get('id')));
  return { ok: true };
});
