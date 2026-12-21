import type { VoteRow } from '@fw/shared';
import { db, transaction } from './client';

export async function listForCategory(categoryId: number): Promise<VoteRow[]> {
  return db()<VoteRow[]>`select option_id, member_id, value from votes where category_id = ${categoryId}`;
}

export async function listAll(): Promise<(VoteRow & { categoryId: number })[]> {
  return db()<(VoteRow & { categoryId: number })[]>`select category_id, option_id, member_id, value from votes`;
}

/** Mis votos en todas las categorías "Más probable que" (una opción por categoría). */
export async function myFamilyVotes(memberId: number): Promise<{ categoryId: number; optionId: number }[]> {
  return db()<{ categoryId: number; optionId: number }[]>`
    select v.category_id, v.option_id from votes v join categories c on c.id = v.category_id
    where c.section = 'family' and v.member_id = ${memberId}`;
}

export async function mine(categoryId: number, memberId: number): Promise<VoteRow[]> {
  return db()<VoteRow[]>`
    select option_id, member_id, value from votes
    where category_id = ${categoryId} and member_id = ${memberId}
    order by value`;
}

/** Reemplaza todos mis votos de la categoría (modos votación y ranking). */
export async function replaceMine(categoryId: number, memberId: number, entries: { optionId: number; value: number }[]) {
  await transaction(async (t) => {
    await t`delete from votes where category_id = ${categoryId} and member_id = ${memberId}`;
    for (const e of entries) {
      await t`
        insert into votes (category_id, option_id, member_id, value)
        values (${categoryId}, ${e.optionId}, ${memberId}, ${e.value})`;
    }
  });
}

/** Guarda o cambia un voto puntual (modos tinder y estrellas). */
export async function upsertOne(categoryId: number, memberId: number, optionId: number, value: number) {
  await db()`
    insert into votes (category_id, option_id, member_id, value)
    values (${categoryId}, ${optionId}, ${memberId}, ${value})
    on conflict (category_id, member_id, option_id) do update set value = excluded.value, created_at = now()`;
}

export async function clearMine(categoryId: number, memberId: number) {
  await db()`delete from votes where category_id = ${categoryId} and member_id = ${memberId}`;
}
