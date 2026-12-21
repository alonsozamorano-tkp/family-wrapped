import { members, party, state } from '@fw/db';
import { screenSchema, type ScreenData } from '@fw/shared';
import { handler, readBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { applyScreen, buildScreenView } from '@/lib/server';

/** Datos para la pantalla grande (/fiesta). */
export const GET = handler(async (): Promise<ScreenData> => {
  await requireAdmin();
  const [s, people, reactions, participants] = await Promise.all([
    state.get(),
    members.listPublic(),
    party.recentReactions(8),
    party.participants(),
  ]);
  return {
    state: s,
    members: people,
    view: await buildScreenView(s.screen),
    reactions: s.partyUnlocked ? reactions : [],
    participants: participants.length,
  };
});

/** Cambia lo que se ve en la pantalla grande. */
export const PUT = handler(async (req) => {
  await requireAdmin();
  await applyScreen(await readBody(req, screenSchema));
  return { ok: true };
});
