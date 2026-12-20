import { categories, comments, options } from '@fw/db';
import { commentSchema } from '@fw/shared';
import { ApiError, handler, idParam, notFound, readBody, type IdCtx } from '@/lib/api';
import { requireMember } from '@/lib/auth';

async function loadCategory(ctx: IdCtx) {
  const id = await idParam(ctx);
  const category = await categories.get(id);
  if (!category || category.phase === 'draft') notFound('Categoría no encontrada');
  return category;
}

export const GET = handler(async (_req, ctx: IdCtx) => {
  await requireMember();
  const category = await loadCategory(ctx);
  return comments.list(category.id);
});

export const POST = handler(async (req, ctx: IdCtx) => {
  const me = await requireMember();
  const category = await loadCategory(ctx);
  if (!category.allowComments) throw new ApiError(400, 'Esta categoría no tiene comentarios');
  const { body, optionId } = await readBody(req, commentSchema);
  if (optionId && (await options.getCategoryId(optionId)) !== category.id) {
    throw new ApiError(400, 'Esa opción no es de esta categoría');
  }
  await comments.add({ categoryId: category.id, memberId: me.id, optionId: optionId ?? null, body });
  return { ok: true };
});
