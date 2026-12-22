import { about } from '@fw/db';
import { aboutAnswersSchema, type AboutItem } from '@fw/shared';
import { handler, readBody } from '@/lib/api';
import { requireMember } from '@/lib/auth';

/** Mis datos "sobre mí" (pistas para los juegos de la fiesta). */
export const GET = handler(async (): Promise<{ items: AboutItem[] }> => {
  const me = await requireMember();
  const [fields, answers] = await Promise.all([about.listFields(), about.answersOf(me.id)]);
  return { items: fields.map((f) => ({ ...f, value: answers.find((a) => a.fieldId === f.id)?.value ?? '' })) };
});

export const PUT = handler(async (req) => {
  const me = await requireMember();
  const { answers } = await readBody(req, aboutAnswersSchema);
  await about.save(me.id, answers);
  return { ok: true };
});
