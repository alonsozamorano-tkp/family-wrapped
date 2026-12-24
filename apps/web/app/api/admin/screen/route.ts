import { members, party, state } from '@fw/db';
import { screenSchema, type ScreenData } from '@fw/shared';
import { handler, readBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { pushHistory } from '@/lib/autopilot';
import { applyScreen, buildScreenView, pendingItems } from '@/lib/server';

// Cuántos premios quedan: no cambia a cada segundo, así que lo guardamos 5 s (la tele pregunta seguido)
let pendingCache: { at: number; n: number } | null = null;
async function pendingCount() {
  if (pendingCache && Date.now() - pendingCache.at < 5000) return pendingCache.n;
  const n = (await pendingItems().catch(() => [])).length;
  pendingCache = { at: Date.now(), n };
  return n;
}

/**
 * Datos para la pantalla grande (/fiesta). Corte más corto (5 s): si una conexión muerta la cuelga,
 * se descarta y se reintenta al tiro con una nueva, en vez de esperar 9 s y fallar.
 */
export const GET = handler(async (): Promise<ScreenData> => {
  await requireAdmin();
  const [s, people, participants, pending] = await Promise.all([
    state.get(),
    members.listPublic(),
    party.participants().catch(() => []),
    pendingCount(),
  ]);
  return {
    state: s,
    members: people,
    view: await buildScreenView(s.screen),
    participants: participants.filter((p) => p.online).length,
    pendingCount: pending,
  };
}, { timeoutMs: 5000 });

/** Cambia lo que se ve en la pantalla grande. */
export const PUT = handler(async (req) => {
  await requireAdmin();
  const body = await readBody(req, screenSchema);
  const before = (await state.get()).screen;
  await applyScreen(body);
  if (JSON.stringify(before) !== JSON.stringify(body)) await pushHistory(before);
  return { ok: true };
});
