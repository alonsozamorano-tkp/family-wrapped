import type { Category, CategoryInput, CategoryPhase, CategoryWithStatus } from '@fw/shared';
import { db } from './client';

export async function listAll(): Promise<Category[]> {
  return db()<Category[]>`select * from categories order by sort_order, id`;
}

/** Categorías visibles para un integrante, con su avance personal. */
export async function listForMember(memberId: number): Promise<CategoryWithStatus[]> {
  return db()<CategoryWithStatus[]>`
    select c.*,
      (select count(*)::int from votes v where v.category_id = c.id and v.member_id = ${memberId}) as my_votes,
      (select count(*)::int from nominations n join options o on o.id = n.option_id
        where o.category_id = c.id and n.member_id = ${memberId}) as my_nominations,
      (select count(*)::int from options o where o.category_id = c.id) as option_count,
      (select count(*)::int from options o where o.category_id = c.id
        and (c.allow_self_vote or o.member_id is distinct from ${memberId})) as eligible_count,
      (select b.choice from bets b where b.member_id = ${memberId} and b.target_kind = 'category'
        and b.target_id = c.id) as my_bet,
      -- Portada: una foto de algún candidato, elegida al azar pero estable (no delata al ganador)
      (select coalesce(o.image_url, member_photo(o.member_id, c.id::text)) from options o
        where o.category_id = c.id and coalesce(o.image_url, member_photo(o.member_id, c.id::text)) is not null
        order by md5(o.id::text || '-' || c.id::text) limit 1) as cover_url
    from categories c
    where c.phase <> 'draft'
    order by c.sort_order, c.id`;
}

export async function get(id: number): Promise<Category | null> {
  const [c] = await db()<Category[]>`select * from categories where id = ${id}`;
  return c ?? null;
}

export async function create(i: CategoryInput): Promise<Category> {
  const [c] = await db()<Category[]>`
    insert into categories (title, description, emoji, section, mode, phase, option_kind, members_can_nominate,
      max_nominations, max_votes, allow_self_vote, allow_comments, sort_order)
    values (${i.title}, ${i.description}, ${i.emoji}, ${i.section}, ${i.mode}, ${i.phase}, ${i.optionKind}, ${i.membersCanNominate},
      ${i.maxNominations}, ${i.maxVotes}, ${i.allowSelfVote}, ${i.allowComments}, ${i.sortOrder})
    returning *`;
  return c!;
}

export async function update(id: number, patch: Partial<CategoryInput>): Promise<Category | null> {
  const current = await get(id);
  if (!current) return null;
  const i = { ...current, ...patch };
  const [c] = await db()<Category[]>`
    update categories set
      title = ${i.title}, description = ${i.description}, emoji = ${i.emoji}, section = ${i.section}, mode = ${i.mode},
      phase = ${i.phase}, option_kind = ${i.optionKind}, members_can_nominate = ${i.membersCanNominate},
      max_nominations = ${i.maxNominations}, max_votes = ${i.maxVotes}, allow_self_vote = ${i.allowSelfVote},
      allow_comments = ${i.allowComments}, sort_order = ${i.sortOrder}
    where id = ${id}
    returning *`;
  return c ?? null;
}

export async function setPhase(id: number, phase: CategoryPhase) {
  await db()`update categories set phase = ${phase} where id = ${id}`;
}

/** Cierra todo lo que esté en nominación o votación (se usa al liberar la fiesta). */
export async function closeAllOpen() {
  await db()`update categories set phase = 'closed' where phase in ('nominating', 'voting')`;
}

export async function remove(id: number) {
  await db()`delete from bets where target_kind = 'category' and target_id = ${id}`;
  await db()`delete from categories where id = ${id}`;
}

export async function listBySection(section: string): Promise<Category[]> {
  return db()<Category[]>`select * from categories where section = ${section} order by sort_order, id`;
}

export async function nextSortOrder(): Promise<number> {
  const [row] = await db()<{ n: number }[]>`select coalesce(max(sort_order), 0)::int + 1 as n from categories`;
  return row?.n ?? 1;
}

/** Al cambiar el modo, los votos anteriores pierden sentido: se borran. */
export async function clearVotes(id: number) {
  await db()`delete from votes where category_id = ${id}`;
}
