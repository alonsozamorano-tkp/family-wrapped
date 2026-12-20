import { members } from '@fw/db';
import { memberPatchSchema } from '@fw/shared';
import { ApiError, handler, idParam, notFound, readBody, type IdCtx } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

export const PATCH = handler(async (req, ctx: IdCtx) => {
  await requireAdmin();
  const id = await idParam(ctx);
  const body = await readBody(req, memberPatchSchema);
  try {
    const m = await members.update(id, body);
    if (!m) notFound('Integrante no encontrado');
    return m;
  } catch (e) {
    if ((e as { code?: string }).code === '23505') throw new ApiError(400, 'Ya existe alguien con ese nombre');
    throw e;
  }
});

/** Ojo: borra también sus votos, nominaciones y comentarios. */
export const DELETE = handler(async (_req, ctx: IdCtx) => {
  await requireAdmin();
  await members.remove(await idParam(ctx));
  return { ok: true };
});
