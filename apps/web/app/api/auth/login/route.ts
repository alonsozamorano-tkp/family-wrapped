import { members } from '@fw/db';
import { loginSchema } from '@fw/shared';
import { ApiError, handler, readBody } from '@/lib/api';
import { hashPin, startMemberSession, verifyPin } from '@/lib/auth';

export const POST = handler(async (req) => {
  const { memberId, pin } = await readBody(req, loginSchema);
  const m = await members.getAuth(memberId);
  if (!m) throw new ApiError(404, 'No existe ese integrante');

  if (m.lockedUntil && new Date(m.lockedUntil) > new Date()) {
    throw new ApiError(429, 'Demasiados intentos. Espera 5 minutos o pide al admin que resetee tu PIN.');
  }

  // Primera vez: el PIN que escribe queda como su PIN.
  if (!m.pinHash) {
    const ok = await members.setInitialPin(m.id, hashPin(pin));
    if (!ok) throw new ApiError(409, 'Ese perfil ya tiene PIN. Vuelve a intentarlo.');
    await startMemberSession(m);
    return { ok: true, created: true };
  }

  if (!verifyPin(pin, m.pinHash)) {
    await members.registerFailure(m.id);
    throw new ApiError(401, 'PIN incorrecto');
  }

  await members.resetFailures(m.id);
  await startMemberSession(m);
  return { ok: true, created: false };
});
