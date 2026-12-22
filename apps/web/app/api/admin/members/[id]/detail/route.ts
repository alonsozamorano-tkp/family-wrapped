import { about, members, music, profile } from '@fw/db';
import { aboutAnswersSchema, musicSchema, profileAnswersSchema, type AdminMemberDetail } from '@fw/shared';
import { z } from 'zod';
import { handler, idParam, notFound, readBody, type IdCtx } from '@/lib/api';
import { saveAnswers } from '@/lib/answers';
import { requireAdmin } from '@/lib/auth';

/** Ficha completa de un integrante: datos, fotos, respuestas de "Mi año en datos" y música. */
export const GET = handler(async (_req, ctx: IdCtx): Promise<AdminMemberDetail> => {
  await requireAdmin();
  const id = await idParam(ctx);
  const [all, photos, questions, answers, entry, fields, aboutAnswers] = await Promise.all([
    members.listAdmin(),
    members.photos(id),
    profile.listQuestions(true),
    profile.answersOfMember(id),
    music.get(id),
    about.listFields(),
    about.answersOf(id),
  ]);
  const member = all.find((m) => m.id === id);
  if (!member) notFound('Integrante no encontrado');
  return {
    member: member!,
    photos,
    maxPhotos: members.MAX_PHOTOS,
    questions: questions.map((q) => ({ ...q, answer: answers.find((a) => a.questionId === q.id) ?? null })),
    about: fields.map((f) => ({ ...f, value: aboutAnswers.find((a) => a.fieldId === f.id)?.value ?? '' })),
    music: entry
      ? { minutes: entry.minutes, topArtists: entry.topArtists, topSongs: entry.topSongs, topGenre: entry.topGenre, note: entry.note }
      : null,
  };
});

const bodySchema = z.object({
  answers: profileAnswersSchema.shape.answers.optional(),
  music: musicSchema.optional(),
  about: aboutAnswersSchema.shape.answers.optional(),
});

/** El admin corrige respuestas (aunque la pregunta esté cerrada) y la música de un integrante. */
export const PUT = handler(async (req, ctx: IdCtx) => {
  await requireAdmin();
  const id = await idParam(ctx);
  const body = await readBody(req, bodySchema);
  if (body.answers?.length) await saveAnswers(id, body.answers, { anyPhase: true });
  if (body.about?.length) await about.save(id, body.about);
  if (body.music) {
    await music.upsert(id, {
      minutes: body.music.minutes,
      topArtists: body.music.topArtists.filter(Boolean),
      topSongs: body.music.topSongs.filter(Boolean),
      topGenre: body.music.topGenre,
      note: body.music.note,
    });
  }
  return { ok: true };
});
