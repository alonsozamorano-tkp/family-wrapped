import { members } from '@fw/db';
import { handler } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

/** Progreso de cada integrante (votar, apostar y datos), para la lista del admin. */
export const GET = handler(async () => {
  await requireAdmin();
  return members.progressAll();
});

/** Forzar el recálculo del progreso de todos. */
export const POST = handler(async () => {
  await requireAdmin();
  await members.recomputeCompletion();
  return members.progressAll();
});
