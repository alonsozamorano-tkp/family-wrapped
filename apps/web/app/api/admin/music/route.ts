import { music } from '@fw/db';
import { handler } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

export const GET = handler(async () => {
  await requireAdmin();
  return music.listAll();
});
