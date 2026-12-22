import type { FamilyStats } from '@fw/shared';
import { db } from './client';

/** Pares (categoría, integrante) de quienes ya votaron y nominaron. Para el panel de participación. */
export async function participation() {
  const sql = db();
  const voters = await sql<{ categoryId: number; memberId: number }[]>`
    select distinct category_id, member_id from votes`;
  const nominators = await sql<{ categoryId: number; memberId: number }[]>`
    select distinct o.category_id, n.member_id from nominations n join options o on o.id = n.option_id`;
  const optionCounts = await sql<{ categoryId: number; n: number }[]>`
    select category_id, count(*)::int as n from options group by category_id`;
  return { voters, nominators, optionCounts };
}

export async function family(): Promise<FamilyStats> {
  const sql = db();
  const [totals] = await sql<FamilyStats['totals'][]>`
    select
      (select count(*)::int from votes) as votes,
      (select count(*)::int from nominations) as nominations,
      (select count(*)::int from bets) as comments,
      (select coalesce(sum(minutes), 0)::int from music_entries) as minutes,
      (select count(*)::int from music_entries where minutes is not null) as music_count`;

  const topListeners = await sql<FamilyStats['topListeners']>`
    select m.id, m.name, m.emoji, m.color, member_photo(m.id) as photo_url, e.minutes
    from music_entries e join members m on m.id = e.member_id
    where e.minutes is not null
    order by e.minutes desc limit 3`;

  // (Se llama topCommenters por compatibilidad; ahora son los que más nominaron.)
  const topCommenters = await sql<FamilyStats['topCommenters']>`
    select m.id, m.name, m.emoji, m.color, member_photo(m.id) as photo_url, count(*)::int as n
    from nominations c join members m on m.id = c.member_id
    group by m.id order by n desc, m.name limit 3`;

  const topVoters = await sql<FamilyStats['topVoters']>`
    select m.id, m.name, m.emoji, m.color, member_photo(m.id) as photo_url, count(*)::int as n
    from votes v join members m on m.id = v.member_id
    group by m.id order by n desc, m.name limit 3`;

  const topArtists = await sql<FamilyStats['topArtists']>`
    select min(trim(t.artist)) as label, count(*)::int as n
    from music_entries e, jsonb_array_elements_text(e.top_artists) as t(artist)
    where trim(t.artist) <> ''
    group by lower(trim(t.artist))
    order by n desc, label limit 5`;

  const topGenres = await sql<FamilyStats['topGenres']>`
    select min(trim(top_genre)) as label, count(*)::int as n
    from music_entries where trim(top_genre) <> ''
    group by lower(trim(top_genre))
    order by n desc, label limit 5`;

  return {
    totals: totals ?? { votes: 0, nominations: 0, comments: 0, minutes: 0, musicCount: 0 },
    topListeners: [...topListeners],
    topCommenters: [...topCommenters],
    topVoters: [...topVoters],
    topArtists: [...topArtists],
    topGenres: [...topGenres],
  };
}

export async function ping() {
  await db()`select 1`;
}
