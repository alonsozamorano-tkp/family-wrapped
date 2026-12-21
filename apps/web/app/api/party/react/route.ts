import { party, state } from '@fw/db';
import { reactionSchema } from '@fw/shared';
import { ApiError, handler, readBody } from '@/lib/api';
import { requireMember } from '@/lib/auth';

/** Manda un emoji a la pantalla grande. */
export const POST = handler(async (req) => {
  const me = await requireMember();
  const { emoji } = await readBody(req, reactionSchema);
  if (!(await state.get()).partyUnlocked) throw new ApiError(400, 'La fiesta todavía no empieza');
  await party.react(me.id, emoji);
  return { ok: true };
});
