import { categories, options } from '@fw/db';
import { optionInputSchema } from '@fw/shared';
import { handler, idParam, notFound, readBody, type IdCtx } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

/**
 * Cuerpo:
 *  { allMembers: true }                    agrega a toda la familia como opciones
 *  { memberId }                            agrega a una persona
 *  { label, description?, imageUrl? }      agrega una opción de texto
 */
export const POST = handler(async (req, ctx: IdCtx) => {
  await requireAdmin();
  const id = await idParam(ctx);
  if (!(await categories.get(id))) notFound('Categoría no encontrada');
  const body = await readBody(req, optionInputSchema);
  if ('allMembers' in body) await options.addAllMembers(id);
  else if ('memberId' in body) await options.addMember(id, body.memberId);
  else await options.addText(id, { label: body.label, description: body.description, imageUrl: body.imageUrl || null });
  return { ok: true };
});
