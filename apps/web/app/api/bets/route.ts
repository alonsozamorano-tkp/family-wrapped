import { bets } from '@fw/db';
import { betClearSchema, betSchema } from '@fw/shared';
import { ApiError, handler, readBody } from '@/lib/api';
import { requireMember } from '@/lib/auth';
import { betsLocked, placeBet } from '@/lib/server';

/** Apuesta quién gana una categoría (choice = opción) o una pregunta numérica (choice = integrante). */
export const POST = handler(async (req) => {
  const me = await requireMember();
  const { targetKind, targetId, choice } = await readBody(req, betSchema);
  await placeBet(me, targetKind, targetId, choice);
  return { ok: true };
});

export const DELETE = handler(async (req) => {
  const me = await requireMember();
  const { targetKind, targetId } = await readBody(req, betClearSchema);
  if (await betsLocked()) throw new ApiError(400, 'Las apuestas se cerraron: ya empezó la fiesta 🎉');
  await bets.clear(me.id, targetKind, targetId);
  return { ok: true };
});
