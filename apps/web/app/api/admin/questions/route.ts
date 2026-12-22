import { profile } from '@fw/db';
import { questionInputSchema } from '@fw/shared';
import { handler, readBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

export const GET = handler(async () => {
  await requireAdmin();
  return profile.listAdmin();
});

export const POST = handler(async (req) => {
  await requireAdmin();
  return profile.createQuestion({ ...(await readBody(req, questionInputSchema)), phase: 'open' });
});
