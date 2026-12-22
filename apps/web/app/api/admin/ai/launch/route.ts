import { ApiError, handler } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { launchSurprise } from '@/lib/server';

/** Lanza ahora la siguiente sorpresa de Claude (sin esperar a que toque). */
export const POST = handler(async () => {
  await requireAdmin();
  const round = await launchSurprise();
  if (!round) throw new ApiError(400, 'No quedan sorpresas en cola. Genera más en /admin/ia.');
  return { ok: true, prompt: round.prompt };
});
