import { handler, idParam, type IdCtx } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { removeGuessWho } from '@/lib/gamePlan';

/** Quita de la cola un "Adivina quién es" preparado por Claude (el id es su posición en el orden). */
export const DELETE = handler(async (_req, ctx: IdCtx) => {
  await requireAdmin();
  await removeGuessWho(await idParam(ctx));
  return { ok: true };
});
