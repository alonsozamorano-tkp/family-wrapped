import { categories, profile, state } from '@fw/db';
import { statePatchSchema } from '@fw/shared';
import { scheduleNext } from '@/lib/ai';
import { ApiError, handler, readBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

/** Liberar/bloquear la fiesta y cambiar su fecha. */
export const PATCH = handler(async (req) => {
  await requireAdmin();
  const body = await readBody(req, statePatchSchema);

  if (body.partyAt !== undefined) {
    if (body.partyAt !== null && Number.isNaN(Date.parse(body.partyAt))) throw new ApiError(400, 'Fecha inválida');
    await state.setPartyAt(body.partyAt);
  }
  if (body.partyUnlocked !== undefined) {
    if (body.partyUnlocked && body.closeVoting) {
      await categories.closeAllOpen();
      await profile.closeAllOpen();
    }
    await state.setUnlocked(body.partyUnlocked);
    if (body.partyUnlocked) await scheduleNext();
  }
  return state.get();
});
