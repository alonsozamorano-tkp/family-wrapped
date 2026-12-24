import { db, transaction } from './client';

export type OptionReactionKind = 'super' | 'poop';
/** Super likes que tiene cada persona en toda la app. */
export const SUPER_LIKES_PER_MEMBER = 2;

export interface CategoryReactions {
  counts: Record<number, { super: number; poop: number }>;
  mine: Record<number, OptionReactionKind>;
  superLeft: number;
}

/** Conteos de una categoría, mis reacciones en ella y cuántos super likes me quedan (en total). */
export async function forCategory(categoryId: number, memberId: number): Promise<CategoryReactions> {
  const [rows, [used]] = await Promise.all([
    db()<{ optionId: number; kind: OptionReactionKind; n: number; mine: boolean }[]>`
      select r.option_id, r.kind, count(*)::int as n, bool_or(r.member_id = ${memberId}) as mine
      from option_reactions r join options o on o.id = r.option_id
      where o.category_id = ${categoryId}
      group by r.option_id, r.kind`,
    db()<{ n: number }[]>`select count(*)::int as n from option_reactions where member_id = ${memberId} and kind = 'super'`,
  ]);
  const counts: CategoryReactions['counts'] = {};
  const mine: CategoryReactions['mine'] = {};
  for (const r of rows) {
    const c = (counts[r.optionId] ??= { super: 0, poop: 0 });
    c[r.kind] = r.n;
    if (r.mine) mine[r.optionId] = r.kind;
  }
  return { counts, mine, superLeft: Math.max(0, SUPER_LIKES_PER_MEMBER - (used?.n ?? 0)) };
}

export class ReactionError extends Error {}

/**
 * Pone, cambia o quita (kind = null) mi reacción a una nominación.
 * No aplica a los candidatos automáticos (integrantes que agregó el sistema) ni a nominaciones propias.
 */
export async function set(memberId: number, optionId: number, kind: OptionReactionKind | null) {
  return transaction(async (t) => {
    // Un candado por persona: dos toques rápidos no pueden pasar del límite de super likes.
    await t`select pg_advisory_xact_lock(84210, ${memberId})`;
    const [opt] = await t<{ categoryId: number; memberId: number | null; createdBy: number | null; nominatedByMe: boolean }[]>`
      select o.category_id, o.member_id, o.created_by,
        exists (select 1 from nominations n where n.option_id = o.id and n.member_id = ${memberId}) as nominated_by_me
      from options o where o.id = ${optionId}`;
    if (!opt) throw new ReactionError('Esa nominación ya no existe');
    if (opt.memberId !== null && opt.createdBy === null) throw new ReactionError('Los candidatos automáticos no reciben super likes ni cacas');
    if (opt.createdBy === memberId || opt.nominatedByMe) throw new ReactionError('No puedes reaccionar a tu propia nominación');

    if (kind === null) {
      await t`delete from option_reactions where option_id = ${optionId} and member_id = ${memberId}`;
    } else {
      if (kind === 'super') {
        const [used] = await t<{ n: number }[]>`
          select count(*)::int as n from option_reactions
          where member_id = ${memberId} and kind = 'super' and option_id <> ${optionId}`;
        if ((used?.n ?? 0) >= SUPER_LIKES_PER_MEMBER)
          throw new ReactionError(`Ya usaste tus ${SUPER_LIKES_PER_MEMBER} super likes. Quita uno para dárselo a otra nominación.`);
      }
      await t`
        insert into option_reactions (option_id, member_id, kind) values (${optionId}, ${memberId}, ${kind})
        on conflict (option_id, member_id) do update set kind = excluded.kind, created_at = now()`;
    }
    const [c] = await t<{ super: number; poop: number; used: number }[]>`
      select
        count(*) filter (where option_id = ${optionId} and kind = 'super')::int as super,
        count(*) filter (where option_id = ${optionId} and kind = 'poop')::int as poop,
        count(*) filter (where member_id = ${memberId} and kind = 'super')::int as used
      from option_reactions where option_id = ${optionId} or member_id = ${memberId}`;
    return {
      kind,
      super: c?.super ?? 0,
      poop: c?.poop ?? 0,
      superLeft: Math.max(0, SUPER_LIKES_PER_MEMBER - (c?.used ?? 0)),
    };
  });
}

/** Super likes y cacas que recibió cada persona en las cosas que nominó (para los logros del final). */
export async function receivedByMember(): Promise<{ memberId: number; superLikes: number; poops: number }[]> {
  return db()<{ memberId: number; superLikes: number; poops: number }[]>`
    with mine as (
      select option_id, member_id from nominations
      union
      select id, created_by from options where created_by is not null
    )
    select m.member_id,
      count(*) filter (where r.kind = 'super')::int as super_likes,
      count(*) filter (where r.kind = 'poop')::int as poops
    from mine m join option_reactions r on r.option_id = m.option_id
    group by m.member_id`;
}
