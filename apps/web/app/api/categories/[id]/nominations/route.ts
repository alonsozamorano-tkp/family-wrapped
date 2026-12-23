import { categories, options } from '@fw/db';
import { mediaLabel, nominateSchema, removeNominationSchema } from '@fw/shared';
import { ApiError, handler, idParam, notFound, readBody, type IdCtx } from '@/lib/api';
import { requireMember } from '@/lib/auth';
import { assertPreParty } from '@/lib/server';

export const POST = handler(async (req, ctx: IdCtx) => {
  const me = await requireMember();
  const id = await idParam(ctx);
  const category = await categories.get(id);
  if (!category) notFound('Categoría no encontrada');
  await assertPreParty('Las nominaciones');
  if (category.optionKind === 'member') throw new ApiError(400, 'En esta categoría toda la familia ya es candidata');

  // Solo nombre y foto. Si el nombre ya estaba nominado, se suma tu nominación a esa opción.
  const body = await readBody(req, nominateSchema);
  if (category.mediaKind) {
    // Película, serie, juego…: se nomina eligiendo una ficha de la búsqueda (misma ficha = misma opción).
    if (!body.media || body.media.kind !== category.mediaKind) throw new ApiError(400, 'Elige una opción de la búsqueda');
    const before = new Set((await options.list(id)).map((o) => o.id));
    const optionId = await options.nominate({
      categoryId: id,
      memberId: me.id,
      target: { kind: 'media', media: body.media, label: mediaLabel(body.media) },
      reason: '',
    });
    return { ok: true, optionId, existed: before.has(optionId) };
  }
  const label = (body.label ?? '').replace(/\s+/g, ' ').trim();
  if (!label) throw new ApiError(400, 'Escribe el nombre de lo que nominas');
  if (!body.imageUrl) throw new ApiError(400, 'Falta la foto');
  const before = new Set((await options.list(id)).map((o) => o.id));
  const optionId = await options.nominate({
    categoryId: id,
    memberId: me.id,
    target: { kind: 'text', label, description: '', imageUrl: body.imageUrl },
    reason: '',
  });
  return { ok: true, optionId, existed: before.has(optionId) };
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
