import { members } from '@fw/db';
import { handler } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

/** Progreso de cada integrante (votar, apostar y datos), para la lista del admin. */
export const GET = handler(async () => {
  await requireAdmin();
  return members.progressAll();
});
