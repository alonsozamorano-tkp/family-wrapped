import type { CommentItem } from '@fw/shared';
import { db } from './client';

export async function list(categoryId: number, limit = 200): Promise<CommentItem[]> {
  return db()<CommentItem[]>`
    select c.id, c.category_id, c.option_id, c.member_id, m.name as member_name, m.emoji as member_emoji,
      m.color as member_color, member_photo(m.id, c.id::text) as member_photo, c.body, c.created_at
    from comments c join members m on m.id = c.member_id
    where c.category_id = ${categoryId}
    order by c.created_at desc
    limit ${limit}`;
}

export async function add(input: { categoryId: number; memberId: number; optionId: number | null; body: string }) {
  await db()`
    insert into comments (category_id, option_id, member_id, body)
    values (${input.categoryId}, ${input.optionId}, ${input.memberId}, ${input.body})`;
}

export async function get(id: number): Promise<{ id: number; memberId: number } | null> {
  const [c] = await db()<{ id: number; memberId: number }[]>`select id, member_id from comments where id = ${id}`;
  return c ?? null;
}

export async function remove(id: number) {
  await db()`delete from comments where id = ${id}`;
}

export async function countByMember(): Promise<{ memberId: number; n: number }[]> {
  return db()<{ memberId: number; n: number }[]>`select member_id, count(*)::int as n from comments group by member_id`;
}
