import type { MusicEntry, MusicEntryWithMember } from '@fw/shared';
import { db, toJson } from './client';

export async function get(memberId: number): Promise<MusicEntry | null> {
  const [e] = await db()<MusicEntry[]>`select * from music_entries where member_id = ${memberId}`;
  return e ?? null;
}

export async function getWithMember(memberId: number): Promise<MusicEntryWithMember | null> {
  const [e] = await db()<MusicEntryWithMember[]>`
    select e.*, m.name, m.emoji, m.color, member_photo(m.id) as photo_url
    from music_entries e join members m on m.id = e.member_id
    where e.member_id = ${memberId}`;
  return e ?? null;
}

export async function listAll(): Promise<MusicEntryWithMember[]> {
  return db()<MusicEntryWithMember[]>`
    select e.*, m.name, m.emoji, m.color, member_photo(m.id) as photo_url
    from music_entries e join members m on m.id = e.member_id
    order by m.sort_order, m.name`;
}

export async function upsert(memberId: number, e: Omit<MusicEntry, 'memberId' | 'updatedAt'>) {
  await db()`
    insert into music_entries (member_id, minutes, top_artists, top_songs, top_genre, note, artists_media, songs_media, updated_at)
    values (${memberId}, ${e.minutes}, ${toJson(e.topArtists)}::text::jsonb, ${toJson(e.topSongs)}::text::jsonb,
      ${e.topGenre}, ${e.note}, ${toJson(e.artistsMedia ?? [])}::text::jsonb, ${toJson(e.songsMedia ?? [])}::text::jsonb, now())
    on conflict (member_id) do update set
      minutes = excluded.minutes, top_artists = excluded.top_artists, top_songs = excluded.top_songs,
      top_genre = excluded.top_genre, note = excluded.note,
      artists_media = excluded.artists_media, songs_media = excluded.songs_media, updated_at = now()`;
}
