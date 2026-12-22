import { categories } from '@fw/db';
import { categoryInputSchema } from '@fw/shared';
import { handler, readBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { ensureFamilyOptions, normalizeCategory } from '@/lib/server';

export const GET = handler(async () => {
  await requireAdmin();
  return categories.listAll();
});

export const POST = handler(async (req) => {
  await requireAdmin();
  const c = await categories.create(normalizeCategory({ ...(await readBody(req, categoryInputSchema)), phase: 'voting' }));
  await ensureFamilyOptions(c);
  return c;
});
