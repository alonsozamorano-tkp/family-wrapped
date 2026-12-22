import { logs } from '@fw/db';
import { handler } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

export const GET = handler(async (req) => {
  await requireAdmin();
  const q = new URL(req.url).searchParams;
  const level = q.get('level') || undefined;
  const source = q.get('source') || undefined;
  const [rows, summary] = await Promise.all([logs.list({ level, source, limit: 400 }), logs.summary()]);
  return { rows, summary };
});

export const DELETE = handler(async () => {
  await requireAdmin();
  await logs.clear();
  return { ok: true };
});
