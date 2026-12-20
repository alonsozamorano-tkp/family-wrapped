import { categories, members, options } from '@fw/db';
import { nominateSchema, removeNominationSchema } from '@fw/shared';
import { ApiError, handler, idParam, notFound, readBody, type IdCtx } from '@/lib/api';
import { requireMember } from '@/lib/auth';

export const POST = handler(async (req, ctx: IdCtx) => {
  const me = await requireMember();
  const id = await idParam(ctx);
  const category = await categories.get(id);
  if (!category || category.phase === 'draft') notFound('Categoría no encontrada');
  if (category.phase !== 'nominating') throw new ApiError(400, 'Las nominaciones de esta categoría están cerradas');
  if (!category.membersCanNominate) throw new ApiError(400, 'En esta categoría las opciones las define el admin');

  const body = await readBody(req, nominateSchema);
  let target: Parameters<typeof options.nominate>[0]['target'];

  if (category.optionKind === 'member') {
    if (!body.targetMemberId) throw new ApiError(400, 'Elige a quién nominas');
    const person = await members.get(body.targetMemberId);
    if (!person) throw new ApiError(400, 'Esa persona no existe');
    target = { kind: 'member', memberId: person.id, name: person.name };
  } else {
    if (!body.label) throw new ApiError(400, 'Escribe tu nominación');
    target = { kind: 'text', label: body.label, description: body.description ?? '', imageUrl: body.imageUrl || null };
  }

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
  if (category.phase !== 'nominating') throw new ApiError(400, 'Las nominaciones de esta categoría están cerradas');
  const { optionId } = await readBody(req, removeNominationSchema);
  await options.removeNomination(id, me.id, optionId);
  return { ok: true };
});
