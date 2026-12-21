import { bets, members, profile } from '@fw/db';
import { questionPatchSchema } from '@fw/shared';
import { handler, idParam, notFound, readBody, type IdCtx } from '@/lib/api';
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
  const q = await profile.updateQuestion(await idParam(ctx), await readBody(req, questionPatchSchema));
  if (!q) notFound('Pregunta no encontrada');
  return q;
});

export const DELETE = handler(async (_req, ctx: IdCtx) => {
  await requireAdmin();
  await profile.removeQuestion(await idParam(ctx));
  return { ok: true };
});
