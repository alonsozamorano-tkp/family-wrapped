import { profile } from '@fw/db';
import { questionInputSchema } from '@fw/shared';
import { ApiError, handler, readBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

export const GET = handler(async () => {
  await requireAdmin();
  return profile.listAdmin();
});

export const POST = handler(async (req) => {
  await requireAdmin();
  const body = await readBody(req, questionInputSchema);
  // "Mis números del 2026": solo preguntas de número.
  if (body.section !== 'basic' && body.kind !== 'number') throw new ApiError(400, 'Las preguntas de Mis números solo pueden ser de número');
  return profile.createQuestion({ ...body, phase: 'open' });
});
