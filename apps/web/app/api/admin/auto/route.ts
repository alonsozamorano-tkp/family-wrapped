import { state } from '@fw/db';
import { z } from 'zod';
import { advance, getAutoSettings, nextLabel, saveAutoSettings, startParty } from '@/lib/autopilot';
import { handler, readBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

/** Estado del modo automático: qué hará "Siguiente" y su configuración. */
export const GET = handler(async () => {
  await requireAdmin();
  const s = await state.get();
  const [label, settings] = await Promise.all([nextLabel(s.screen), getAutoSettings()]);
  return { unlocked: s.partyUnlocked, screen: s.screen, label, settings };
});

const actionSchema = z.object({ action: z.enum(['start', 'next']) });

/** start = abrir la fiesta (sala de espera); next = avanzar un paso. */
export const POST = handler(async (req) => {
  await requireAdmin();
  const { action } = await readBody(req, actionSchema);
  const started = action === 'start' ? await startParty() : null;
  if (action === 'next') await advance();
  const s = await state.get();
  return { label: await nextLabel(s.screen), screen: s.screen, needsAi: started?.needsAi ?? false };
});

const settingsSchema = z.object({
  gameEvery: z.number().int().min(0).max(20).optional(),
  include: z.enum(['all', 'categories', 'questions']).optional(),
  leaderboardAfterGame: z.boolean().optional(),
});

export const PUT = handler(async (req) => {
  await requireAdmin();
  await saveAutoSettings(await readBody(req, settingsSchema));
  return getAutoSettings();
});
