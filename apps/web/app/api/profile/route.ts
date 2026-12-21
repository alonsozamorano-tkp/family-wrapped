import { bets, members, music, profile, state } from '@fw/db';
import { isOwnImageUrl, profileAnswersSchema, type ProfileData } from '@fw/shared';
import { ApiError, handler, readBody } from '@/lib/api';
import { requireMember } from '@/lib/auth';

/** "Mi año en datos": preguntas, mis respuestas y mis apuestas. */
export const GET = handler(async (): Promise<ProfileData> => {
  const me = await requireMember();
  const [questions, answers, myBets, people, entry, s] = await Promise.all([
    profile.listQuestions(),
    profile.answersOfMember(me.id),
    bets.mine(me.id),
    members.listPublic(),
    music.get(me.id),
    state.get(),
  ]);
  return {
    me,
    questions: questions.map((q) => ({
      ...q,
      myAnswer: answers.find((a) => a.questionId === q.id) ?? null,
      myBet: myBets.find((b) => b.targetKind === 'question' && b.targetId === q.id)?.choice ?? null,
    })),
    members: people,
    musicDone: !!entry && (entry.minutes != null || entry.topArtists.length > 0),
    betsLocked: s.partyUnlocked,
  };
});

/** Guarda varias respuestas de una vez. Solo se pueden cambiar las preguntas abiertas. */
export const PUT = handler(async (req) => {
  const me = await requireMember();
  const { answers } = await readBody(req, profileAnswersSchema);
  const questions = new Map((await profile.listQuestions()).map((q) => [q.id, q]));
  for (const a of answers) {
    const q = questions.get(a.questionId);
    if (!q) throw new ApiError(400, 'Una de las preguntas no existe');
    if (q.phase !== 'open') throw new ApiError(400, `"${q.prompt}" ya está cerrada`);
    if (q.kind === 'choice' && a.valueText && !q.choices.includes(a.valueText)) {
      throw new ApiError(400, `Opción inválida en "${q.prompt}"`);
    }
    if (q.kind === 'photo' && a.valueText && !isOwnImageUrl(a.valueText)) {
      throw new ApiError(400, `Foto inválida en "${q.prompt}"`);
    }
    await profile.saveAnswer(me.id, {
      questionId: q.id,
      valueNum: q.kind === 'number' ? a.valueNum : null,
      valueText: q.kind === 'number' ? '' : a.valueText,
    });
  }
  return { ok: true };
});
