import { game } from '@fw/db';
import { roundCreateSchema } from '@fw/shared';
import { handler, readBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { applyScreen, createRound } from '@/lib/server';

export const GET = handler(async () => {
  await requireAdmin();
  return game.list();
});

/** Crea una ronda. Con show:true la pone de inmediato en la pantalla grande. */
export const POST = handler(async (req) => {
  await requireAdmin();
  const { show, ...input } = await readBody(req, roundCreateSchema);
  const round = await createRound(input);
  if (show) await applyScreen({ type: 'round', roundId: round.id });
  return round;
});
