import { game } from '@fw/db';
import { roundPatchSchema } from '@fw/shared';
import { handler, idParam, readBody, type IdCtx } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

/** Cambia el estado: open (responder) → closed (no más respuestas) → revealed (se ve la respuesta). */
export const PATCH = handler(async (req, ctx: IdCtx) => {
  await requireAdmin();
  const { status } = await readBody(req, roundPatchSchema);
  await game.setStatus(await idParam(ctx), status);
  return { ok: true };
});

export const DELETE = handler(async (_req, ctx: IdCtx) => {
  await requireAdmin();
  await game.remove(await idParam(ctx));
  return { ok: true };
});
