import { state } from '@fw/db';
import { z } from 'zod';
import { achievements } from '@fw/db';
import { advance, getAutoSettings, nextLabel, saveAutoSettings, showTrophies, startParty, startTestParty } from '@/lib/autopilot';
import { endTest, getTest } from '@/lib/testMode';
import { handler, readBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

/** Estado del modo automático: qué hará "Siguiente" y su configuración. */
export const GET = handler(async () => {
  await requireAdmin();
  const s = await state.get();
  const [label, settings, test, pending] = await Promise.all([nextLabel(s.screen), getAutoSettings(), getTest(), achievements.unshownKeys()]);
  return { unlocked: s.partyUnlocked, screen: s.screen, label, settings, test: { active: test.active, memberIds: test.memberIds }, pendingTrophies: pending.length };
});

const actionSchema = z.object({
  action: z.enum(['start', 'next', 'test', 'endTest', 'trophies']),
  memberIds: z.array(z.number().int().positive()).max(20).optional(),
});

/** start = abrir la fiesta (sala de espera); next = avanzar un paso. */
export const POST = handler(async (req) => {
  await requireAdmin();
  const { action, memberIds } = await readBody(req, actionSchema);
  const started = action === 'start' ? await startParty() : null;
  if (action === 'next') await advance();
  if (action === 'test') await startTestParty(memberIds?.length ? memberIds : []);
  if (action === 'endTest') await endTest();
  if (action === 'trophies') await showTrophies('next');
  const s = await state.get();
  return { label: await nextLabel(s.screen), screen: s.screen, needsAi: started?.needsAi ?? false };
});

const settingsSchema = z.object({
  gameEvery: z.number().int().min(0).max(20).optional(),
  include: z.enum(['all', 'categories', 'questions', 'demo']).optional(),
  leaderboardAfterGame: z.boolean().optional(),
  timeline: z.enum(['middle', 'after_intro', 'off']).optional(),
});

export const PUT = handler(async (req) => {
  await requireAdmin();
  await saveAutoSettings(await readBody(req, settingsSchema));
  return getAutoSettings();
});
