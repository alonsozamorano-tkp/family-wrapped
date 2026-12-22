import { bets, members, music, profile, state } from '@fw/db';
import { profileAnswersSchema, type ProfileData } from '@fw/shared';
import { handler, readBody } from '@/lib/api';
import { saveAnswers } from '@/lib/answers';
import { requireMember } from '@/lib/auth';
import { canSeeReveals, hideReveals } from '@/lib/testMode';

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
    questions: hideReveals(questions, await canSeeReveals(me.id), 'open').map((q) => ({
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
  await saveAnswers(me.id, answers);
  return { ok: true };
});
