import { logs, state } from '@fw/db';
import type { PartyScreen } from '@fw/shared';
import { z } from 'zod';
import { achievements } from '@fw/db';
import { advance, FINISH_AFTER, finishParty, getAutoSettings, goBack, nextLabel, pushHistory, revealedSoFar, saveAutoSettings, showTrophies, startParty, startTestParty } from '@/lib/autopilot';
import { endTest, getTest } from '@/lib/testMode';
import { handler, readBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

/** Estado del modo automático: qué hará "Siguiente" y su configuración. */
export const GET = handler(async () => {
  await requireAdmin();
  const s = await state.get();
  const [label, settings, test, pending, revealed] = await Promise.all([nextLabel(s.screen), getAutoSettings(), getTest(), achievements.unshownKeys(), revealedSoFar().catch(() => 0)]);
  // "Terminar fiesta" aparece después de un par de rondas
  const canFinish = (s.partyUnlocked || test.active) && s.screen.type !== 'final' && revealed >= FINISH_AFTER;
  return { unlocked: s.partyUnlocked, screen: s.screen, label, settings, test: { active: test.active, memberIds: test.memberIds }, pendingTrophies: pending.length, canFinish };
}, { timeoutMs: 5000 });

const actionSchema = z.object({
  action: z.enum(['start', 'next', 'back', 'test', 'endTest', 'trophies', 'finish']),
  memberIds: z.array(z.number().int().positive()).max(20).optional(),
});

/** Pantalla en pocas palabras, para el registro. */
function describe(sc: PartyScreen | null | undefined): string {
  if (!sc || typeof sc !== 'object') return '(vacía)';
  const extra = 'slide' in sc ? `#${sc.slide}` : 'step' in sc ? `:${String(sc.step)}` : 'categoryId' in sc ? `#${sc.categoryId}` : '';
  return `${sc.type}${extra}`;
}

/** start = abrir la fiesta (sala de espera); next = avanzar un paso. */
export const POST = handler(async (req) => {
  await requireAdmin();
  const { action, memberIds } = await readBody(req, actionSchema);
  const before = (await state.get()).screen;
  const started = action === 'start' ? await startParty() : null;
  if (action === 'next') {
    await advance();
    const after = (await state.get()).screen;
    if (JSON.stringify(after) !== JSON.stringify(before)) await pushHistory(before);
  }
  if (action === 'back') await goBack();
  if (action === 'finish') {
    await finishParty();
    await pushHistory(before);
  }
  if (action === 'test') await startTestParty(memberIds?.length ? memberIds : []);
  if (action === 'endTest') await endTest();
  if (action === 'trophies') await showTrophies('next');
  const s = await state.get();
  // Rastro de la fiesta en el registro (Admin → Registro, filtro "info"): qué pantalla había y cuál quedó
  void logs.record({ source: 'server', level: 'info', method: 'POST', path: '/api/admin/auto', status: 200, message: `${action}: ${describe(before)} → ${describe(s.screen)}` });
  // Si calcular la etiqueta falla, el paso igual quedó hecho: no lo convertimos en error
  const label = await nextLabel(s.screen).catch((e: Error) => {
    void logs.record({ source: 'server', level: 'error', path: '/api/admin/auto (etiqueta)', status: 200, message: e.message, detail: e.stack ?? '' });
    return 'Siguiente';
  });
  return { label, screen: s.screen, needsAi: started?.needsAi ?? false };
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
