import { stats } from '@fw/db';
import { handler } from '@/lib/api';

export const dynamic = 'force-dynamic';

/** Lo llama el cron de Vercel una vez al día: mantiene despierta la base de Supabase. */
export const GET = handler(async () => {
  await stats.ping();
  return { ok: true, at: new Date().toISOString() };
});
