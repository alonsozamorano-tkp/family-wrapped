import { db } from './client';

export interface AboutField {
  id: number;
  prompt: string;
  clue: string;
  sortOrder: number;
}

export interface AboutAnswer {
  fieldId: number;
  memberId: number;
  value: string;
}

export async function listFields(): Promise<AboutField[]> {
  return db()<AboutField[]>`select id, prompt, clue, sort_order from about_fields order by sort_order, id`;
}

export async function createField(f: { prompt: string; clue: string; sortOrder: number }) {
  const [row] = await db()<AboutField[]>`
    insert into about_fields (prompt, clue, sort_order) values (${f.prompt}, ${f.clue}, ${f.sortOrder})
    returning id, prompt, clue, sort_order`;
  return row!;
}

export async function updateField(id: number, f: { prompt: string; clue: string; sortOrder: number }) {
  await db()`update about_fields set prompt = ${f.prompt}, clue = ${f.clue}, sort_order = ${f.sortOrder} where id = ${id}`;
}

export async function removeField(id: number) {
  await db()`delete from about_fields where id = ${id}`;
}

export async function answersOf(memberId: number): Promise<AboutAnswer[]> {
  return db()<AboutAnswer[]>`select field_id, member_id, value from about_answers where member_id = ${memberId} and value <> ''`;
}

export async function allAnswers(): Promise<AboutAnswer[]> {
  return db()<AboutAnswer[]>`select field_id, member_id, value from about_answers where value <> ''`;
}

/** Guarda (o borra, si viene vacío) varias respuestas de un integrante. */
export async function save(memberId: number, answers: { fieldId: number; value: string }[]) {
  for (const a of answers) {
    const value = a.value.trim();
    if (!value) await db()`delete from about_answers where field_id = ${a.fieldId} and member_id = ${memberId}`;
    else
      await db()`
        insert into about_answers (field_id, member_id, value, updated_at) values (${a.fieldId}, ${memberId}, ${value}, now())
        on conflict (field_id, member_id) do update set value = excluded.value, updated_at = now()`;
  }
}

/** Cuántos datos completó cada integrante. */
export async function counts(): Promise<{ memberId: number; n: number }[]> {
  return db()<{ memberId: number; n: number }[]>`
    select member_id, count(*)::int as n from about_answers a join about_fields f on f.id = a.field_id
    where a.value <> '' group by member_id`;
}
