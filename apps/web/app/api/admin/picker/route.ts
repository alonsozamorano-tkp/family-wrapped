import { pickerSchema } from '@fw/shared';
import { handler, readBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { pendingItems, startPicker } from '@/lib/server';

/** Lo que queda por revelar (para elegir a mano). */
export const GET = handler(async () => {
  await requireAdmin();
  return pendingItems();
});

/** Elige al azar la siguiente categoría y muestra la animación en la tele. */
export const POST = handler(async (req) => {
  await requireAdmin();
  const { style, include } = await readBody(req, pickerSchema);
  return startPicker(style, include ?? 'all');
});
