import { members, options } from '@fw/db';
import { memberInputSchema } from '@fw/shared';
import { ApiError, handler, readBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

export const GET = handler(async () => {
  await requireAdmin();
  return members.listAdmin();
});

export const POST = handler(async (req) => {
  await requireAdmin();
  const body = await readBody(req, memberInputSchema);
  try {
    const m = await members.create(body);
    if (m) await options.addMemberToFamilyCategories(m.id);
    return m;
  } catch (e) {
    if ((e as { code?: string }).code === '23505') throw new ApiError(400, 'Ya existe alguien con ese nombre');
    throw e;
  }
});
