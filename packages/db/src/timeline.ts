import { db } from './client';

export interface TimelineRow {
  id: number;
  memberId: number | null;
  title: string;
  eventDate: string; // YYYY-MM-DD
  photoUrl: string;
  createdAt: string;
  likes: number;
  likedByMe: boolean;
  comments: number;
  authorName: string | null;
  authorEmoji: string | null;
  authorColor: string | null;
  authorPhoto: string | null;
}

export interface TimelineComment {
  id: number;
  eventId: number;
  memberId: number | null;
  text: string;
  createdAt: string;
  name: string | null;
  emoji: string | null;
  color: string | null;
  photoUrl: string | null;
}

/** Todos los eventos, ordenados por fecha, con likes y comentarios contados. */
export async function list(memberId: number | null): Promise<TimelineRow[]> {
  return db()<TimelineRow[]>`
    select e.id, e.member_id, e.title, to_char(e.event_date, 'YYYY-MM-DD') as event_date, e.photo_url, e.created_at,
      (select count(*)::int from timeline_likes l where l.event_id = e.id) as likes,
      exists (select 1 from timeline_likes l where l.event_id = e.id and l.member_id = ${memberId}) as liked_by_me,
      (select count(*)::int from timeline_comments c where c.event_id = e.id) as comments,
      m.name as author_name, m.emoji as author_emoji, m.color as author_color, member_photo(m.id, e.id::text) as author_photo
    from timeline_events e left join members m on m.id = e.member_id
    order by e.event_date, e.id`;
}

export async function get(id: number) {
  const [e] = await db()<{ id: number; memberId: number | null }[]>`select id, member_id from timeline_events where id = ${id}`;
  return e ?? null;
}

export async function create(e: { memberId: number | null; title: string; date: string; photoUrl: string }) {
  const [row] = await db()<{ id: number }[]>`
    insert into timeline_events (member_id, title, event_date, photo_url) values (${e.memberId}, ${e.title}, ${e.date}::date, ${e.photoUrl})
    returning id`;
  return row!.id;
}

export async function update(id: number, e: { title: string; date: string; photoUrl: string }) {
  await db()`update timeline_events set title = ${e.title}, event_date = ${e.date}::date, photo_url = ${e.photoUrl} where id = ${id}`;
}

export async function remove(id: number) {
  await db()`delete from timeline_events where id = ${id}`;
}

/** Da o quita el like. Devuelve si quedó con like. */
export async function toggleLike(eventId: number, memberId: number): Promise<boolean> {
  const del = await db()`delete from timeline_likes where event_id = ${eventId} and member_id = ${memberId} returning event_id`;
  if (del.length) return false;
  await db()`insert into timeline_likes (event_id, member_id) values (${eventId}, ${memberId}) on conflict do nothing`;
  return true;
}

export async function comments(eventId: number): Promise<TimelineComment[]> {
  return db()<TimelineComment[]>`
    select c.id, c.event_id, c.member_id, c.text, c.created_at, m.name, m.emoji, m.color, member_photo(m.id) as photo_url
    from timeline_comments c left join members m on m.id = c.member_id
    where c.event_id = ${eventId} order by c.id`;
}

export async function allComments(): Promise<TimelineComment[]> {
  return db()<TimelineComment[]>`
    select c.id, c.event_id, c.member_id, c.text, c.created_at, m.name, m.emoji, m.color, member_photo(m.id) as photo_url
    from timeline_comments c left join members m on m.id = c.member_id order by c.id`;
}

export async function addComment(eventId: number, memberId: number, text: string) {
  await db()`insert into timeline_comments (event_id, member_id, text) values (${eventId}, ${memberId}, ${text})`;
}

export async function getComment(id: number) {
  const [c] = await db()<{ id: number; memberId: number | null; eventId: number }[]>`select id, member_id, event_id from timeline_comments where id = ${id}`;
  return c ?? null;
}

export async function removeComment(id: number) {
  await db()`delete from timeline_comments where id = ${id}`;
}

/** Quiénes dieron like (para la tele). */
export async function allLikes(): Promise<{ eventId: number; memberId: number }[]> {
  return db()<{ eventId: number; memberId: number }[]>`select event_id, member_id from timeline_likes order by created_at`;
}

export async function photoUrls(): Promise<string[]> {
  const rows = await db()<{ photoUrl: string }[]>`select photo_url from timeline_events`;
  return rows.map((r) => r.photoUrl);
}

/** Cumpleaños del integrante (pregunta tipo fecha "¿Cuándo es tu cumpleaños?"), como YYYY-MM-DD o MM-DD. */
export async function birthdayOf(memberId: number): Promise<string | null> {
  const [row] = await db()<{ valueText: string }[]>`
    select a.value_text from profile_answers a join profile_questions q on q.id = a.question_id
    where a.member_id = ${memberId} and q.kind = 'date' and q.prompt ilike '%cumplea%' and a.value_text <> ''
    order by q.id limit 1`;
  return row?.valueText ?? null;
}
