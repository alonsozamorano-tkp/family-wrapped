import { achievements, members } from '@fw/db';
import { z } from 'zod';
import { ACHIEVEMENTS, getDefs, saveDef } from '@/lib/achievements';
import { ApiError, handler, readBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

/** Trofeos: nombre, ícono y descripción (editables) y quién los ganó. */
export const GET = handler(async () => {
  await requireAdmin();
  const [defs, rows, people] = await Promise.all([getDefs(), achievements.list(), members.listPublic()]);
  const name = new Map(people.map((p) => [p.id, p.name]));
  return {
    items: Object.keys(ACHIEVEMENTS).map((key) => ({
      key,
      ...defs[key]!,
      original: ACHIEVEMENTS[key]!,
      winners: rows.filter((r) => r.key === key).map((r) => name.get(r.memberId) ?? '?'),
    })),
  };
});

const schema = z.object({
  key: z.string(),
  title: z.string().trim().max(60).optional(),
  description: z.string().trim().max(160).optional(),
  icon: z.string().trim().max(8).optional(),
  reset: z.boolean().optional(),
});

export const PUT = handler(async (req) => {
  await requireAdmin();
  const b = await readBody(req, schema);
  if (!ACHIEVEMENTS[b.key]) throw new ApiError(400, 'Ese trofeo no existe');
  await saveDef(b.key, b.reset ? null : { title: b.title, description: b.description, icon: b.icon });
  return { ok: true };
});
