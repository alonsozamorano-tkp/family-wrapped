import { UserError, toJsonMedia, type MediaItem, type OptionItem } from '@fw/shared';
import { db, transaction } from './client';

export async function list(categoryId: number): Promise<OptionItem[]> {
  return db()<OptionItem[]>`
    select o.id, o.category_id, coalesce(m.name, o.label) as label, o.description, o.image_url, o.media,
      o.member_id, m.emoji as member_emoji, m.color as member_color, member_photo(m.id, o.id::text) as member_photo, o.created_by,
      (select count(*)::int from nominations n where n.option_id = o.id) as nomination_count,
      coalesce((select json_agg(n.reason order by n.created_at) from nominations n
        where n.option_id = o.id and n.reason <> ''), '[]'::json) as reasons
    from options o
    left join members m on m.id = o.member_id
    where o.category_id = ${categoryId}
    order by o.created_at, o.id`;
}

/** Todas las opciones de todas las categorías (para calcular la tabla de puntajes de una vez). */
export async function listAll(): Promise<OptionItem[]> {
  return db()<OptionItem[]>`
    select o.id, o.category_id, coalesce(m.name, o.label) as label, o.description, o.image_url, o.media,
      o.member_id, m.emoji as member_emoji, m.color as member_color, member_photo(m.id, o.id::text) as member_photo, o.created_by,
      (select count(*)::int from nominations n where n.option_id = o.id) as nomination_count,
      coalesce((select json_agg(n.reason order by n.created_at) from nominations n
        where n.option_id = o.id and n.reason <> ''), '[]'::json) as reasons
    from options o
    left join members m on m.id = o.member_id
    order by o.created_at, o.id`;
}

/** Todas las nominaciones (quién nominó qué opción), para la tabla final. */
export async function nominationsAll(): Promise<{ optionId: number; memberId: number }[]> {
  return db()<{ optionId: number; memberId: number }[]>`select option_id, member_id from nominations`;
}

/** Opciones de las categorías "Más probable que": { categoryId, memberId, optionId } */
export async function familyOptionMap(): Promise<{ categoryId: number; memberId: number; id: number }[]> {
  return db()<{ categoryId: number; memberId: number; id: number }[]>`
    select o.category_id, o.member_id, o.id from options o
    join categories c on c.id = o.category_id
    where c.section = 'family' and o.member_id is not null`;
}

/** Agrega a un integrante nuevo como opción en todas las categorías "Más probable que". */
export async function addMemberToFamilyCategories(memberId: number) {
  await db()`
    insert into options (category_id, label, member_id)
    select c.id, m.name, m.id from categories c, members m
    where c.option_kind = 'member' and m.id = ${memberId}
    on conflict (category_id, member_id) do nothing`;
}

export async function getCategoryId(optionId: number): Promise<number | null> {
  const [row] = await db()<{ categoryId: number }[]>`select category_id from options where id = ${optionId}`;
  return row?.categoryId ?? null;
}

/** Opción creada por el admin. */
export async function addText(categoryId: number, input: { label: string; description?: string; imageUrl?: string | null }) {
  try {
    await db()`
      insert into options (category_id, label, description, image_url)
      values (${categoryId}, ${input.label}, ${input.description ?? ''}, ${input.imageUrl || null})`;
  } catch (e) {
    if ((e as { code?: string }).code === '23505') throw new UserError('Esa opción ya existe');
    throw e;
  }
}

export async function addMember(categoryId: number, memberId: number) {
  await db()`
    insert into options (category_id, label, member_id)
    select ${categoryId}, name, id from members where id = ${memberId}
    on conflict (category_id, member_id) do nothing`;
}

export async function addAllMembers(categoryId: number) {
  await db()`
    insert into options (category_id, label, member_id)
    select ${categoryId}, name, id from members
    on conflict (category_id, member_id) do nothing`;
}

export async function remove(optionId: number) {
  await db()`delete from options where id = ${optionId}`;
}

export interface NominateInput {
  categoryId: number;
  memberId: number;
  target:
    | { kind: 'member'; memberId: number; name: string }
    | { kind: 'text'; label: string; description: string; imageUrl: string | null }
    | { kind: 'media'; media: MediaItem; label: string };
  reason: string;
}

/** Nominación de un integrante. Si la opción ya existe, suma su nominación a la existente. */
export async function nominate(input: NominateInput): Promise<number> {
  return transaction(async (t) => {
    let optionId: number;
    if (input.target.kind === 'member') {
      const [o] = await t<{ id: number }[]>`
        insert into options (category_id, label, member_id, created_by)
        values (${input.categoryId}, ${input.target.name}, ${input.target.memberId}, ${input.memberId})
        on conflict (category_id, member_id) do update set label = excluded.label
        returning id`;
      optionId = o!.id;
    } else if (input.target.kind === 'media') {
      // Misma ficha externa (mismo id en TMDB/IGDB/Deezer) = misma opción: se suma la nominación.
      const m = input.target.media;
      const ext = `${m.source}:${m.kind}:${m.id}`;
      const [existing] = await t<{ id: number }[]>`
        select id from options where category_id = ${input.categoryId} and external_id = ${ext}`;
      if (existing) optionId = existing.id;
      else {
        const [o] = await t<{ id: number }[]>`
          insert into options (category_id, label, description, image_url, created_by, external_id, media)
          values (${input.categoryId}, ${input.target.label}, ${m.year ? String(m.year) : m.kind === 'track' ? m.subtitle : ''}, ${m.image},
            ${input.memberId}, ${ext}, ${toJsonMedia(m)}::text::jsonb)
          on conflict (category_id, lower(label)) where member_id is null do update set external_id = coalesce(options.external_id, excluded.external_id)
          returning id`;
        optionId = o!.id;
      }
    } else {
      // Mismo nombre (sin importar mayúsculas ni espacios) = misma opción: se suma la nominación.
      const [existing] = await t<{ id: number }[]>`
        select id from options
        where category_id = ${input.categoryId} and member_id is null
          and lower(btrim(regexp_replace(label, '[[:space:]]+', ' ', 'g'))) = lower(btrim(regexp_replace(${input.target.label}, '[[:space:]]+', ' ', 'g')))`;
      if (existing) {
        optionId = existing.id;
        if (input.target.imageUrl) {
          await t`update options set image_url = ${input.target.imageUrl} where id = ${optionId} and image_url is null`;
        }
      } else {
        const [o] = await t<{ id: number }[]>`
          insert into options (category_id, label, description, image_url, created_by)
          values (${input.categoryId}, ${input.target.label}, ${input.target.description}, ${input.target.imageUrl}, ${input.memberId})
          returning id`;
        optionId = o!.id;
      }
    }

    await t`
      insert into nominations (option_id, member_id, reason)
      values (${optionId}, ${input.memberId}, ${input.reason})
      on conflict (option_id, member_id) do update set reason = excluded.reason`;
    return optionId;
  });
}

/** Quita mi nominación. Si la opción la creó un integrante y ya nadie la nomina, se borra. */
export async function removeNomination(categoryId: number, memberId: number, optionId: number) {
  await transaction(async (t) => {
    const deleted = await t`
      delete from nominations n using options o
      where n.option_id = o.id and o.category_id = ${categoryId}
        and n.option_id = ${optionId} and n.member_id = ${memberId}
      returning n.option_id`;
    if (deleted.length === 0) throw new UserError('No tenías esa nominación', 404);
    await t`
      delete from options o
      where o.id = ${optionId} and o.created_by is not null
        and not exists (select 1 from nominations n where n.option_id = o.id)
        and not exists (select 1 from votes v where v.option_id = o.id)`;
  });
}

/** Ids de las opciones que nominé en una categoría. */
export async function myNominations(categoryId: number, memberId: number): Promise<number[]> {
  const rows = await db()<{ optionId: number }[]>`
    select n.option_id from nominations n join options o on o.id = n.option_id
    where o.category_id = ${categoryId} and n.member_id = ${memberId}`;
  return rows.map((r) => r.optionId);
}
