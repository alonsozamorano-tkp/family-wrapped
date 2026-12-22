import { achievements, db } from '@fw/db';
import { handler } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

/**
 * Después del ensayo: vuelve a dejar todas las categorías y preguntas sin revelar.
 * No borra votos, nominaciones ni apuestas.
 */
export const POST = handler(async () => {
  await requireAdmin();
  const cats = await db()`update categories set phase = 'voting' where phase = 'revealed' returning id`;
  const qs = await db()`update profile_questions set phase = 'open' where phase = 'revealed' returning id`;
  await achievements.clear(); // los logros del ensayo también se borran
  return { categories: cats.length, questions: qs.length };
});
