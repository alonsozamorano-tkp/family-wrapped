import { gameGuessSchema } from '@fw/shared';
import { handler, readBody } from '@/lib/api';
import { requireMember } from '@/lib/auth';
import { gameGuess } from '@/lib/games';

/** Un integrante responde el juego que está en pantalla (un solo intento). */
export const POST = handler(async (req) => {
  const me = await requireMember();
  const { gameId, choice } = await readBody(req, gameGuessSchema);
  return gameGuess(gameId, me.id, choice);
});
