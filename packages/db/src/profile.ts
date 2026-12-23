import { toJsonMedia, type AdminQuestion, type MediaItem, type ProfileAnswer, type ProfileQuestion, type ProfileQuestionInput, type QuestionPhase } from '@fw/shared';
import { db, toJson } from './client';

// value_num es numeric en Postgres (llega como texto): lo convertimos con ::float8.

export async function listQuestions(includeDraft = false): Promise<ProfileQuestion[]> {
  return includeDraft
    ? db()<ProfileQuestion[]>`select * from profile_questions order by sort_order, id`
    : db()<ProfileQuestion[]>`select * from profile_questions where phase <> 'draft' and not is_demo order by sort_order, id`;
}

export async function listAdmin(): Promise<AdminQuestion[]> {
  return db()<AdminQuestion[]>`
    select q.*,
      (select count(*)::int from profile_answers a where a.question_id = q.id
        and (a.value_num is not null or a.value_text <> '')) as answer_count,
      (select count(*)::int from bets b where b.target_kind = 'question' and b.target_id = q.id) as bet_count
    from profile_questions q order by q.sort_order, q.id`;
}

export async function getQuestion(id: number): Promise<ProfileQuestion | null> {
  const [q] = await db()<ProfileQuestion[]>`select * from profile_questions where id = ${id}`;
  return q ?? null;
}

export async function createQuestion(i: ProfileQuestionInput): Promise<ProfileQuestion> {
  const [q] = await db()<ProfileQuestion[]>`
    insert into profile_questions (prompt, kind, unit, choices, phase, sort_order, section, clue, in_party)
    values (${i.prompt}, ${i.kind}, ${i.unit}, ${toJson(i.choices)}::text::jsonb, ${i.phase}, ${i.sortOrder},
      ${i.section}, ${i.clue}, ${i.inParty})
    returning *`;
  return q!;
}

export async function updateQuestion(id: number, patch: Partial<ProfileQuestionInput>): Promise<ProfileQuestion | null> {
  const current = await getQuestion(id);
  if (!current) return null;
  const i = { ...current, ...patch };
  const [q] = await db()<ProfileQuestion[]>`
    update profile_questions set prompt = ${i.prompt}, kind = ${i.kind}, unit = ${i.unit},
      choices = ${toJson(i.choices)}::text::jsonb, phase = ${i.phase}, sort_order = ${i.sortOrder},
      section = ${i.section}, clue = ${i.clue}, in_party = ${i.inParty}
    where id = ${id} returning *`;
  return q ?? null;
}

export async function setPhase(id: number, phase: QuestionPhase) {
  await db()`update profile_questions set phase = ${phase} where id = ${id}`;
}


export async function removeQuestion(id: number) {
  await db()`delete from bets where target_kind = 'question' and target_id = ${id}`;
  await db()`delete from profile_questions where id = ${id}`;
}

export async function answersFor(questionId: number): Promise<ProfileAnswer[]> {
  return db()<ProfileAnswer[]>`
    select question_id, member_id, value_num::float8 as value_num, value_text, value_media from profile_answers
    where question_id = ${questionId} and (value_num is not null or value_text <> '')`;
}

export async function answersOfMember(memberId: number): Promise<ProfileAnswer[]> {
  return db()<ProfileAnswer[]>`select question_id, member_id, value_num::float8 as value_num, value_text, value_media from profile_answers where member_id = ${memberId}`;
}

export async function allAnswers(): Promise<ProfileAnswer[]> {
  return db()<ProfileAnswer[]>`
    select question_id, member_id, value_num::float8 as value_num, value_text, value_media from profile_answers where value_num is not null or value_text <> ''`;
}

export async function saveAnswer(memberId: number, a: { questionId: number; valueNum: number | null; valueText: string; valueMedia?: MediaItem | null }) {
  await db()`
    insert into profile_answers (question_id, member_id, value_num, value_text, value_media, updated_at)
    values (${a.questionId}, ${memberId}, ${a.valueNum}, ${a.valueText}, ${toJsonMedia(a.valueMedia)}::text::jsonb, now())
    on conflict (question_id, member_id) do update set
      value_num = excluded.value_num, value_text = excluded.value_text, value_media = excluded.value_media, updated_at = now()`;
}

/** Cuántas respuestas con pista ("Adivina quién es") tiene cada integrante. */
export async function clueCounts(): Promise<{ memberId: number; n: number }[]> {
  return db()<{ memberId: number; n: number }[]>`
    select a.member_id, count(*)::int as n from profile_answers a join profile_questions q on q.id = a.question_id
    where q.clue <> '' and q.kind <> 'photo' and q.phase <> 'draft' and (a.value_num is not null or a.value_text <> '')
    group by a.member_id`;
}

/** Preguntas con pista y las respuestas de un integrante (para armar las pistas). */
export async function cluesOf(memberId: number): Promise<{ clue: string; kind: string; valueNum: number | null; valueText: string }[]> {
  return db()<{ clue: string; kind: string; valueNum: number | null; valueText: string }[]>`
    select q.clue, q.kind, a.value_num::float8 as value_num, a.value_text
    from profile_answers a join profile_questions q on q.id = a.question_id
    where a.member_id = ${memberId} and q.clue <> '' and q.kind <> 'photo' and q.phase <> 'draft'
      and (a.value_num is not null or a.value_text <> '')`;
}
