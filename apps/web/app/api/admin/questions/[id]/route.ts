import { bets, members, profile } from '@fw/db';
import { questionPatchSchema } from '@fw/shared';
import { ApiError, handler, idParam, notFound, readBody, type IdCtx } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

/** Detalle con todas las respuestas y apuestas (solo admin). */
export const GET = handler(async (_req, ctx: IdCtx) => {
  await requireAdmin();
  const id = await idParam(ctx);
  const question = await profile.getQuestion(id);
  if (!question) notFound('Pregunta no encontrada');
  const [answers, people, qBets] = await Promise.all([profile.answersFor(id), members.listPublic(), bets.listForTarget('question', id)]);
  return { question, answers, members: people, bets: qBets };
});

export const PATCH = handler(async (req, ctx: IdCtx) => {
  await requireAdmin();
  const id = await idParam(ctx);
  const body = await readBody(req, questionPatchSchema);
  const current = await profile.getQuestion(id);
  if (!current) notFound('Pregunta no encontrada');
  const section = body.section ?? current.section;
  const kind = body.kind ?? current.kind;
  if (section !== 'basic' && kind !== 'number') throw new ApiError(400, 'Las preguntas de Mis números solo pueden ser de número');
  const q = await profile.updateQuestion(id, body);
  if (!q) notFound('Pregunta no encontrada');
  return q;
});

export const DELETE = handler(async (_req, ctx: IdCtx) => {
  await requireAdmin();
  await profile.removeQuestion(await idParam(ctx));
  return { ok: true };
});
