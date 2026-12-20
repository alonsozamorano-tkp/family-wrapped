import { members } from '@fw/db';
import { handler, idParam, type IdCtx } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

/** Borra el PIN: la persona crea uno nuevo la próxima vez que entre. */
export const POST = handler(async (_req, ctx: IdCtx) => {
  await requireAdmin();
  await members.resetPin(await idParam(ctx));
  return { ok: true };
});
