import { adminLoginSchema } from '@fw/shared';
import { ApiError, handler, readBody } from '@/lib/api';
import { checkAdminPassword, startAdminSession } from '@/lib/auth';

export const POST = handler(async (req) => {
  const { password } = await readBody(req, adminLoginSchema);
  if (!checkAdminPassword(password)) {
    await new Promise((r) => setTimeout(r, 800)); // frena intentos por fuerza bruta
    throw new ApiError(401, 'Clave incorrecta');
  }
  await startAdminSession();
  return { ok: true };
});
