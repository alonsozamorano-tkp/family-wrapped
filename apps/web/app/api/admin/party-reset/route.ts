import { party } from '@fw/db';
import { handler } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

/** Vacía la sala de espera (útil después de un ensayo). */
export const POST = handler(async () => {
  await requireAdmin();
  await party.resetParticipants();
  return { ok: true };
});
