import { game } from '@fw/db';
import { aiSettingsSchema, type AiAdminData } from '@fw/shared';
import { DEFAULT_PROMPT, getAiSettings, getNextAt, hasApiKey, revealedCount, saveAiSettings } from '@/lib/ai';
import { handler, readBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/** Ajustes de las sorpresas de Claude, prompt por defecto y preguntas en cola. */
export const GET = handler(async (): Promise<AiAdminData> => {
  await requireAdmin();
  const [s, queued, count, nextAt] = await Promise.all([getAiSettings(), game.queued(), revealedCount(), getNextAt()]);
  return { settings: s, defaultPrompt: DEFAULT_PROMPT, hasKey: hasApiKey(), queued, revealedCount: count, nextAt };
});

export const PUT = handler(async (req) => {
  await requireAdmin();
  await saveAiSettings(await readBody(req, aiSettingsSchema));
  return getAiSettings();
});
