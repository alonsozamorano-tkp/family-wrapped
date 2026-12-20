import { categories } from '@fw/db';
import { categoryInputSchema } from '@fw/shared';
import { handler, readBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

export const GET = handler(async () => {
  await requireAdmin();
  return categories.listAll();
});

export const POST = handler(async (req) => {
  await requireAdmin();
  return categories.create(await readBody(req, categoryInputSchema));
});
