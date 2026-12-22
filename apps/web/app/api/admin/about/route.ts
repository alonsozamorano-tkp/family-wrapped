import { about, members } from '@fw/db';
import { aboutFieldSchema } from '@fw/shared';
import { handler, readBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

/** Preguntas "sobre mí" y cuántas completó cada integrante. */
export const GET = handler(async () => {
  await requireAdmin();
  const [fields, counts, people] = await Promise.all([about.listFields(), about.counts(), members.listPublic()]);
  return {
    fields,
    members: people.map((p) => ({ id: p.id, name: p.name, emoji: p.emoji, color: p.color, photoUrl: p.photoUrl, done: counts.find((c) => c.memberId === p.id)?.n ?? 0 })),
  };
});

export const POST = handler(async (req) => {
  await requireAdmin();
  return about.createField(await readBody(req, aboutFieldSchema));
});
