import { members, profile, state } from '@fw/db';
import { gameStartSchema } from '@fw/shared';
import { handler, readBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { gameControl, listGames, recentGames, startGame } from '@/lib/games';

/** Juegos disponibles (con sus condiciones), partidas anteriores y la que está en pantalla. */
export const GET = handler(async () => {
  await requireAdmin();
  const s = await state.get();
  const [games, recent, current, people, clues] = await Promise.all([
    listGames(),
    recentGames(),
    s.screen.type === 'game' ? gameControl(s.screen.gameId).catch(() => null) : Promise.resolve(null),
    members.listPublic(),
    profile.clueCounts(),
  ]);
  // Cuántos datos con pista tiene cada uno (para "Adivina quién es").
  const players = people.map((p) => ({ id: p.id, name: p.name, emoji: p.emoji, color: p.color, photoUrl: p.photoUrl, clues: clues.find((c) => c.memberId === p.id)?.n ?? 0 }));
  return { games, recent, current, players };
});

/** Empieza una partida nueva y la muestra en la tele. */
export const POST = handler(async (req) => {
  await requireAdmin();
  const { kind } = await readBody(req, gameStartSchema);
  const game = await startGame(kind);
  return { id: game.id };
});
