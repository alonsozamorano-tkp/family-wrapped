import { about } from '@fw/db';
import { aboutFieldSchema } from '@fw/shared';
import { handler, idParam, readBody, type IdCtx } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

export const PUT = handler(async (req, ctx: IdCtx) => {
  await requireAdmin();
  await about.updateField(await idParam(ctx), await readBody(req, aboutFieldSchema));
  return { ok: true };
});

export const DELETE = handler(async (_req, ctx: IdCtx) => {
  await requireAdmin();
  await about.removeField(await idParam(ctx));
  return { ok: true };
});
