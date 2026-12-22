import { state } from '@fw/db';
import { gameActionSchema } from '@fw/shared';
import { handler, idParam, readBody, type IdCtx } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { deleteGame, gameAction, gameControl } from '@/lib/games';

export const GET = handler(async (_req, ctx: IdCtx) => {
  await requireAdmin();
  return gameControl(await idParam(ctx));
});

/** Botones del admin: siguiente pista, revelar, etc. */
export const POST = handler(async (req, ctx: IdCtx) => {
  await requireAdmin();
  const id = await idParam(ctx);
  const { action } = await readBody(req, gameActionSchema);
  await gameAction(id, action);
  return gameControl(id);
});

export const DELETE = handler(async (_req, ctx: IdCtx) => {
  await requireAdmin();
  const id = await idParam(ctx);
  const s = await state.get();
  if (s.screen.type === 'game' && s.screen.gameId === id) await state.setScreen({ type: 'lobby' });
  await deleteGame(id);
  return { ok: true };
});
