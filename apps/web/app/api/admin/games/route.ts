import { state } from '@fw/db';
import { gameStartSchema } from '@fw/shared';
import { handler, readBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { gameControl, listGames, recentGames, startGame } from '@/lib/games';

/** Juegos disponibles (con sus condiciones), partidas anteriores y la que está en pantalla. */
export const GET = handler(async () => {
  await requireAdmin();
  const s = await state.get();
  const [games, recent, current] = await Promise.all([
    listGames(),
    recentGames(),
    s.screen.type === 'game' ? gameControl(s.screen.gameId).catch(() => null) : Promise.resolve(null),
  ]);
  return { games, recent, current };
});

/** Empieza una partida nueva y la muestra en la tele. */
export const POST = handler(async (req) => {
  await requireAdmin();
  const { kind } = await readBody(req, gameStartSchema);
  const game = await startGame(kind);
  return { id: game.id };
});
