import { handler } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { surpriseStatus } from '@/lib/server';

export const dynamic = 'force-dynamic';

/** ¿Cuántas sorpresas quedan y si ya toca una? (para el Control fiesta) */
export const GET = handler(async () => {
  await requireAdmin();
  return surpriseStatus();
});
