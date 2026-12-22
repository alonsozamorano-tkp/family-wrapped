import { categories, options } from '@fw/db';
import { nominateSchema, removeNominationSchema } from '@fw/shared';
import { ApiError, handler, idParam, notFound, readBody, type IdCtx } from '@/lib/api';
import { requireMember } from '@/lib/auth';
import { assertPreParty } from '@/lib/server';

export const POST = handler(async (req, ctx: IdCtx) => {
  const me = await requireMember();
  const id = await idParam(ctx);
  const category = await categories.get(id);
  if (!category) notFound('Categoría no encontrada');
  await assertPreParty('Las nominaciones');
  if (category.phase === 'revealed') throw new ApiError(400, 'Esta categoría ya se reveló');
  if (category.optionKind === 'member') throw new ApiError(400, 'En esta categoría toda la familia ya es candidata');

  const body = await readBody(req, nominateSchema);
  if (!body.label) throw new ApiError(400, 'Escribe tu nominación');
  const target: Parameters<typeof options.nominate>[0]['target'] = {
    kind: 'text',
    label: body.label,
    description: body.description ?? '',
    imageUrl: body.imageUrl || null,
  };

  const optionId = await options.nominate({
    categoryId: id,
    memberId: me.id,
    maxNominations: category.maxNominations,
    target,
    reason: body.reason ?? '',
  });
  return { ok: true, optionId };
});

export const DELETE = handler(async (req, ctx: IdCtx) => {
  const me = await requireMember();
  const id = await idParam(ctx);
  const category = await categories.get(id);
  if (!category) notFound('Categoría no encontrada');
  await assertPreParty('Las nominaciones');
  const { optionId } = await readBody(req, removeNominationSchema);
  await options.removeNomination(id, me.id, optionId);
  return { ok: true };
});
