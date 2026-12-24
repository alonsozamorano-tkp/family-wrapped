import { game, partyGames, state } from '@fw/db';
import { handler } from '@/lib/api';
import { requireMember } from '@/lib/auth';
import { isTester } from '@/lib/testMode';

/**
 * Pulso de la fiesta para los celulares: una consulta liviana cada 2 s que solo dice si algo cambió
 * (la pantalla de la tele, o el estado de la ronda / juego en curso). Cuando `key` cambia, el celular
 * pide los datos completos (/api/party). Así no se recalcula todo cada 2 s por cada celular.
 */
export const GET = handler(
  async () => {
    const me = await requireMember();
    const s = await state.get();
    const open = s.partyUnlocked || (await isTester(me.id));
    let extra = '';
    if (open && s.screen?.type === 'round') {
      const r = await game.get(s.screen.roundId);
      extra = r ? r.status : 'x';
    } else if (open && s.screen?.type === 'game') {
      const g = await partyGames.get(s.screen.gameId);
      const st = (g?.state ?? {}) as { shown?: number };
      extra = g ? `${g.status}:${st.shown ?? 0}:${g.winnerId ?? ''}` : 'x';
    }
    return { open, key: `${open ? 1 : 0}|${s.updatedAt}|${extra}` };
  },
  { timeoutMs: 5000 },
);
