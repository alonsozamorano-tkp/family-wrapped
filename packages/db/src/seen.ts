import { db } from './client';

/**
 * Marca algo como visto ahora y devuelve cuándo lo había visto antes (null = nunca).
 * Una sola consulta: el CTE lee el valor anterior antes de actualizarlo.
 */
export async function touch(memberId: number, key: string): Promise<string | null> {
  const [row] = await db()<{ prev: string | null }[]>`
    with prev as (select seen_at from member_seen where member_id = ${memberId} and key = ${key})
    insert into member_seen (member_id, key, seen_at) values (${memberId}, ${key}, now())
    on conflict (member_id, key) do update set seen_at = now()
    returning (select seen_at::text from prev) as prev`;
  return row?.prev ?? null;
}

/** Opciones nominadas por otros después de `since` (las que el integrante todavía no había visto). */
export async function newOptionIds(categoryId: number, memberId: number, since: string | null): Promise<number[]> {
  if (!since) return [];
  const rows = await db()<{ id: number }[]>`
    select id from options
    where category_id = ${categoryId} and member_id is null and created_at > ${since}::timestamptz
      and created_by is distinct from ${memberId}`;
  return rows.map((r) => r.id);
}

export interface NewsRow {
  categoryId: number;
  title: string;
  cover: string | null;
  isNew: boolean;
  newOptions: number;
  voted: boolean;
}

/** Novedades de un integrante: premios que nunca abrió y premios con opciones nuevas desde su última visita. */
export async function news(memberId: number): Promise<{ categories: NewsRow[]; timeline: number }> {
  const [cats, [tl]] = await Promise.all([
    db()<NewsRow[]>`
      select c.id as category_id, c.title, category_cover(c.id) as cover,
        s.seen_at is null as is_new,
        case when s.seen_at is null then 0 else (
          select count(*)::int from options o
          where o.category_id = c.id and o.member_id is null and o.created_at > s.seen_at and o.created_by is distinct from ${memberId}
        ) end as new_options,
        exists (select 1 from votes v where v.category_id = c.id and v.member_id = ${memberId}) as voted
      from categories c
      left join member_seen s on s.member_id = ${memberId} and s.key = 'cat:' || c.id
      where not c.is_demo and c.phase <> 'revealed'
        and (s.seen_at is null or exists (
          select 1 from options o where o.category_id = c.id and o.member_id is null and o.created_at > s.seen_at
            and o.created_by is distinct from ${memberId}))
      order by s.seen_at is null desc, c.sort_order, c.id`,
    db()<{ n: number }[]>`
      select count(*)::int as n from timeline_events e
      where e.member_id <> ${memberId}
        and e.created_at > coalesce((select seen_at from member_seen where member_id = ${memberId} and key = 'timeline'), now())`,
  ]);
  return { categories: cats, timeline: tl?.n ?? 0 };
}
