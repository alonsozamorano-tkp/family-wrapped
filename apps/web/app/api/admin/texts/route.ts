import { z } from 'zod';
import { handler, readBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { DEFAULT_TEXTS, getTexts, saveTexts } from '@/lib/partyTexts';

/** Textos de la presentación (Kitty, vuelta a la fiesta, frase del año). */
export const GET = handler(async () => {
  await requireAdmin();
  return { texts: await getTexts(), defaults: DEFAULT_TEXTS };
});

const t = (n: number) => z.string().max(n).optional();
export const PUT = handler(async (req) => {
  await requireAdmin();
  const body = await readBody(req, z.object({ kittyTitle: t(80), kittyText: t(600), backTitle: t(80), backText: t(400), yearPhrase: t(160) }));
  await saveTexts(body);
  return { texts: await getTexts() };
});
