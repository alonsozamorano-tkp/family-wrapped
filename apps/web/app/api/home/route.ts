import { about, categories, music, profile, state } from '@fw/db';
import type { HomeData } from '@fw/shared';
import { handler } from '@/lib/api';
import { requireMember } from '@/lib/auth';

export const GET = handler(async (): Promise<HomeData> => {
  const me = await requireMember();
  const [s, cats, entry, questions, answers, aboutFields, aboutAnswers] = await Promise.all([
    state.get(),
    categories.listForMember(me.id),
    music.get(me.id),
    profile.listQuestions(),
    profile.answersOfMember(me.id),
    about.listFields(),
    about.answersOf(me.id),
  ]);
  const answered = new Set(answers.filter((a) => a.valueNum !== null || a.valueText.trim() !== '').map((a) => a.questionId));
  return {
    me,
    party: { unlocked: s.partyUnlocked, partyAt: s.partyAt },
    categories: cats,
    musicDone: !!entry && (entry.minutes != null || entry.topArtists.length > 0),
    data: { total: questions.length, done: questions.filter((q) => answered.has(q.id)).length },
    about: { total: aboutFields.length, done: aboutAnswers.filter((a) => aboutFields.some((f) => f.id === a.fieldId)).length },
    betsLocked: s.partyUnlocked,
  };
});
