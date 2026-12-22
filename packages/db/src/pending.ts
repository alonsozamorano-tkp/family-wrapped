import { db } from './client';

export interface PendingRow {
  kind: 'vote' | 'question' | 'music' | 'photo' | 'bet';
  id: number;
  title: string;
  extra: string;
  /** portada (solo categorías): foto de algún candidato */
  cover: string | null;
}

/** Lo que le falta a un integrante (para recomendarle algo al azar). Una sola consulta. */
export async function forMember(memberId: number): Promise<PendingRow[]> {
  return db()<PendingRow[]>`
    select 'vote' as kind, c.id, c.title, c.option_kind as extra,
      (select coalesce(o.image_url, member_photo(o.member_id, c.id::text)) from options o
        where o.category_id = c.id and coalesce(o.image_url, member_photo(o.member_id, c.id::text)) is not null
        order by md5(o.id::text || '-' || c.id::text) limit 1) as cover
    from categories c
    where c.phase <> 'revealed'
      and exists (select 1 from options o where o.category_id = c.id)
      and not exists (select 1 from votes v where v.category_id = c.id and v.member_id = ${memberId})
    union all
    select 'question', q.id, q.prompt, q.section, null from profile_questions q
    where q.phase <> 'draft'
      and not exists (select 1 from profile_answers a where a.question_id = q.id and a.member_id = ${memberId}
        and (a.value_num is not null or a.value_text <> ''))
    union all
    select 'music', 0, '', '', null where not exists (
      select 1 from music_entries e where e.member_id = ${memberId} and (e.minutes is not null or jsonb_array_length(e.top_artists) > 0))
    union all
    select 'photo', 0, '', '', null where not exists (select 1 from member_photos p where p.member_id = ${memberId})
    union all
    select 'bet', c.id, c.title, '', null from categories c
    where c.phase <> 'revealed'
      and exists (select 1 from options o where o.category_id = c.id)
      and not exists (select 1 from bets b where b.member_id = ${memberId} and b.target_kind = 'category' and b.target_id = c.id)`;
}
