import { categories, comments } from '@fw/db';
import { categoryPatchSchema, type AdminCategoryDetail } from '@fw/shared';
import { handler, idParam, notFound, readBody, type IdCtx } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { categoryResults, ensureFamilyOptions, normalizeCategory } from '@/lib/server';

/** El admin ve resultados en cualquier momento (los integrantes no). */
export const GET = handler(async (_req, ctx: IdCtx): Promise<AdminCategoryDetail> => {
  await requireAdmin();
  const category = await categories.get(await idParam(ctx));
  if (!category) notFound('Categoría no encontrada');
  const [r, cm] = await Promise.all([categoryResults(category), comments.list(category.id)]);
  return { category, ...r, comments: cm };
});

export const PATCH = handler(async (req, ctx: IdCtx) => {
  await requireAdmin();
  const id = await idParam(ctx);
  const patch = await readBody(req, categoryPatchSchema);
  const before = await categories.get(id);
  if (!before) notFound('Categoría no encontrada');
  const after = await categories.update(id, normalizeCategory(patch, before));
  if (after) await ensureFamilyOptions(after);
  // Si cambia el modo, los votos anteriores ya no significan lo mismo.
  if (after && before.mode !== after.mode) await categories.clearVotes(id);
  return after;
});

export const DELETE = handler(async (_req, ctx: IdCtx) => {
  await requireAdmin();
  await categories.remove(await idParam(ctx));
  return { ok: true };
});
