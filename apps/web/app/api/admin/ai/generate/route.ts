import { aiGenerateSchema } from '@fw/shared';
import { generateSurprises, prepareParty } from '@/lib/ai';
import { handler, readBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/**
 * Pide a Claude las preguntas sorpresa.
 * { party: true } = al liberar la fiesta: la tele muestra "Preparando fiesta…" mientras tanto.
 */
export const POST = handler(async (req) => {
  await requireAdmin();
  const { party } = await readBody(req, aiGenerateSchema);
  return party ? prepareParty() : generateSurprises();
}, { timeoutMs: 115_000 });
