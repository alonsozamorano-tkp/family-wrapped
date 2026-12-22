import { members } from '@fw/db';
import { z } from 'zod';
import { ApiError, handler, readBody } from '@/lib/api';
import { startMemberSession } from '@/lib/auth';

/**
 * Entrar sin PIN: la persona elige su foto y confirma "¿De verdad eres…?".
 * La sesión queda abierta (cookie de 400 días que se renueva sola) hasta que la cierre a mano.
 */
const schema = z.object({ memberId: z.number().int().positive() });

export const POST = handler(async (req) => {
  const { memberId } = await readBody(req, schema);
  const m = await members.getAuth(memberId);
  if (!m) throw new ApiError(404, 'No existe ese integrante');
  await members.markEntered(m.id);
  await startMemberSession(m);
  return { ok: true };
});
