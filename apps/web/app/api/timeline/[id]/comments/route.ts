import { timeline } from '@fw/db';
import { timelineCommentSchema } from '@fw/shared';
import { ApiError, handler, idParam, notFound, readBody, type IdCtx } from '@/lib/api';
import { isAdmin, requireMember } from '@/lib/auth';
import { toComment } from '@/lib/timeline';

export const POST = handler(async (req, ctx: IdCtx) => {
  const me = await requireMember();
  const id = await idParam(ctx);
  if (!(await timeline.get(id))) notFound('Ese evento ya no existe');
  const { text } = await readBody(req, timelineCommentSchema);
  await timeline.addComment(id, me.id, text);
  return { comments: (await timeline.comments(id)).map((c) => toComment(c, me.id)) };
});

/** Borrar un comentario (?commentId=). Solo el autor o el admin. */
export const DELETE = handler(async (req, ctx: IdCtx) => {
  const me = await requireMember();
  const id = await idParam(ctx);
  const commentId = Number(new URL(req.url).searchParams.get('commentId'));
  const c = await timeline.getComment(commentId);
  if (!c || c.eventId !== id) notFound('Ese comentario ya no existe');
  if (c!.memberId !== me.id && !(await isAdmin())) throw new ApiError(403, 'Solo puedes borrar tus comentarios');
  await timeline.removeComment(commentId);
  return { comments: (await timeline.comments(id)).map((x) => toComment(x, me.id)) };
});
