import type { Member, MemberAdmin, MemberProgress, MemberPublic } from '@fw/shared';
import { db } from './client';

export interface MemberAuth extends Member {
  pinHash: string | null;
  failedAttempts: number;
  lockedUntil: Date | null;
  sessionVersion: number;
}

export async function listPublic(): Promise<MemberPublic[]> {
  return db()<MemberPublic[]>`
    select id, name, emoji, color, member_photo(id) as photo_url, pin_hash is not null as has_pin
    from members order by sort_order, name`;
}

export async function listAdmin(): Promise<MemberAdmin[]> {
  return db()<MemberAdmin[]>`
    select id, name, emoji, color, member_photo(id) as photo_url, sort_order, pin_hash is not null as has_pin,
      (select count(*)::int from member_photos p where p.member_id = members.id) as photo_count
    from members order by sort_order, name`;
}

export async function count(): Promise<number> {
  const [row] = await db()<{ n: number }[]>`select count(*)::int as n from members`;
  return row?.n ?? 0;
}

export async function get(id: number): Promise<Member | null> {
  const [m] = await db()<Member[]>`select id, name, emoji, color, member_photo(id) as photo_url from members where id = ${id}`;
  return m ?? null;
}

export async function getAuth(id: number): Promise<MemberAuth | null> {
  const [m] = await db()<MemberAuth[]>`
    select id, name, emoji, color, member_photo(id) as photo_url, pin_hash, failed_attempts, locked_until, session_version
    from members where id = ${id}`;
  return m ?? null;
}

/** Define el PIN solo si todavía no tenía uno. Devuelve false si alguien se adelantó. */
export async function setInitialPin(id: number, pinHash: string): Promise<boolean> {
  const rows = await db()`
    update members set pin_hash = ${pinHash}, failed_attempts = 0, locked_until = null
    where id = ${id} and pin_hash is null returning id`;
  return rows.length > 0;
}

/** Suma un intento fallido; al 5° bloquea 5 minutos. */
export async function registerFailure(id: number) {
  await db()`
    update members set
      failed_attempts = failed_attempts + 1,
      locked_until = case when failed_attempts + 1 >= 5 then now() + interval '5 minutes' else locked_until end
    where id = ${id}`;
}

export async function resetFailures(id: number) {
  await db()`update members set failed_attempts = 0, locked_until = null where id = ${id}`;
}

/** Borra el PIN (la persona define uno nuevo al entrar) y cierra sus sesiones abiertas. */
export async function resetPin(id: number) {
  await db()`
    update members set pin_hash = null, failed_attempts = 0, locked_until = null,
      session_version = session_version + 1
    where id = ${id}`;
}

export async function create(input: { name: string; emoji: string; color: string; sortOrder: number }) {
  const [m] = await db()<MemberAdmin[]>`
    insert into members (name, emoji, color, sort_order)
    values (${input.name}, ${input.emoji}, ${input.color}, ${input.sortOrder})
    returning id, name, emoji, color, photo_url, sort_order, false as has_pin`;
  return m;
}

export async function update(
  id: number,
  patch: Partial<{ name: string; emoji: string; color: string; sortOrder: number }>,
) {
  const [current] = await db()<MemberAdmin[]>`select id, name, emoji, color, photo_url, sort_order from members where id = ${id}`;
  if (!current) return null;
  const next = { ...current, ...patch };
  const [m] = await db()<MemberAdmin[]>`
    update members set name = ${next.name}, emoji = ${next.emoji}, color = ${next.color}, sort_order = ${next.sortOrder}
    where id = ${id}
    returning id, name, emoji, color, member_photo(id) as photo_url, sort_order, pin_hash is not null as has_pin`;
  return m ?? null;
}

export async function remove(id: number) {
  await db()`delete from members where id = ${id}`;
}

// ── Galería de fotos ──

export interface MemberPhoto {
  id: number;
  memberId: number;
  url: string;
  createdAt: string;
}

export const MAX_PHOTOS = 20;

export async function photos(memberId: number): Promise<MemberPhoto[]> {
  return db()<MemberPhoto[]>`select * from member_photos where member_id = ${memberId} order by created_at, id`;
}

/** Agrega una foto. Devuelve false si ya tiene el máximo. */
export async function addPhoto(memberId: number, url: string): Promise<boolean> {
  const rows = await db()`
    insert into member_photos (member_id, url)
    select ${memberId}, ${url}
    where (select count(*) from member_photos where member_id = ${memberId}) < ${MAX_PHOTOS}
    on conflict (member_id, url) do nothing
    returning id`;
  if (rows.length) await db()`update members set photo_url = null where id = ${memberId}`;
  return rows.length > 0;
}

export async function removePhoto(memberId: number, photoId: number) {
  await db()`delete from member_photos where id = ${photoId} and member_id = ${memberId}`;
  await db()`update members set photo_url = null where id = ${memberId}`;
}

/** Porcentaje de cosas hechas (lo mantienen al día triggers de la base; ver migración 011). */
export async function completion(id: number): Promise<number> {
  const [row] = await db()<{ completion: number }[]>`select completion from members where id = ${id}`;
  return row?.completion ?? 0;
}

export async function photoUrls(memberId: number): Promise<string[]> {
  const rows = await db()<{ url: string }[]>`select url from member_photos where member_id = ${memberId}`;
  return rows.map((r) => r.url);
}

/** Marca que la persona ya entró a la app alguna vez (se usa para "Ya entró" en el admin). */
export async function markEntered(id: number) {
  await db()`update members set pin_hash = coalesce(pin_hash, 'entered'), failed_attempts = 0, locked_until = null where id = ${id}`;
}


/** Progreso de todos (para el admin), con el detalle de votos, apuestas y datos. Misma regla que member_completion. */
export async function progressAll(): Promise<MemberProgress[]> {
  return db()<MemberProgress[]>`
    with cats as (
      select c.id from categories c
      where not c.is_demo and c.phase <> 'revealed' and exists (select 1 from options o where o.category_id = c.id)
    ), qs as (
      select q.id, q.kind, q.in_party, q.phase from profile_questions q where not q.is_demo and q.phase <> 'draft'
    ), bet_qs as (
      select id from qs where kind = 'number' and in_party and phase <> 'revealed'
    )
    select m.id as member_id, m.completion,
      (select count(*)::int from cats where exists (select 1 from votes v where v.category_id = cats.id and v.member_id = m.id)) as voted,
      (select count(*)::int from cats) as votable,
      ((select count(*) from cats where exists (select 1 from bets b where b.member_id = m.id and b.target_kind = 'category' and b.target_id = cats.id))
       + (select count(*) from bet_qs where exists (select 1 from bets b where b.member_id = m.id and b.target_kind = 'question' and b.target_id = bet_qs.id)))::int as bets,
      ((select count(*) from cats) + (select count(*) from bet_qs))::int as bettable,
      (select count(*)::int from qs where exists (
        select 1 from profile_answers a where a.question_id = qs.id and a.member_id = m.id and (a.value_num is not null or a.value_text <> ''))) as answered,
      (select count(*)::int from qs) as questions
    from members m
    order by m.sort_order, m.id`;
}

/** Recalcula el progreso de todos (botón del admin). */
export async function recomputeCompletion(): Promise<void> {
  await db()`update members set completion = member_completion(id)`;
}

/** Para la pantalla de progreso de la fiesta: % completado + comentarios y nominaciones (desempate). */
export async function engagement(): Promise<{ memberId: number; completion: number; comments: number; nominations: number }[]> {
  return db()<{ memberId: number; completion: number; comments: number; nominations: number }[]>`
    select m.id as member_id, m.completion,
      ((select count(*) from comments c where c.member_id = m.id)
        + (select count(*) from timeline_comments tc where tc.member_id = m.id))::int as comments,
      (select count(*)::int from nominations n where n.member_id = m.id) as nominations
    from members m
    order by m.sort_order, m.id`;
}
