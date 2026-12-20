import { options } from '@fw/db';
import { handler, idParam, type IdCtx } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

/** Borra una opción con sus nominaciones y votos. */
export const DELETE = handler(async (_req, ctx: IdCtx) => {
  await requireAdmin();
  await options.remove(await idParam(ctx));
  return { ok: true };
});
