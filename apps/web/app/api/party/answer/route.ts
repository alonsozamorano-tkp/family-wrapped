import { game, state } from '@fw/db';
import { answerSchema } from '@fw/shared';
import { ApiError, handler, readBody } from '@/lib/api';
import { requireMember } from '@/lib/auth';
import { isTester } from '@/lib/testMode';

export const POST = handler(async (req) => {
  const me = await requireMember();
  const { roundId, choice } = await readBody(req, answerSchema);
  const s = await state.get();
  if (!s.partyUnlocked && !(await isTester(me.id))) throw new ApiError(400, 'La fiesta todavía no empieza');
  const round = await game.get(roundId);
  if (!round) throw new ApiError(404, 'Ronda no encontrada');
  if (round.status !== 'open') throw new ApiError(400, 'Las respuestas ya se cerraron');
  if (round.excludedMemberId === me.id) throw new ApiError(400, 'Esta ronda es sobre ti, no puedes responder 🤫');
  const isNumber = round.kind === 'ai' && (round.detail as { answerType?: string }).answerType === 'number';
  if (!isNumber && !round.choices.some((c) => c.id === choice)) throw new ApiError(400, 'Opción inválida');
  await game.answer(round.id, me.id, choice);
  return { ok: true };
});
