import { music } from '@fw/db';
import { musicSchema } from '@fw/shared';
import { ApiError, handler, readBody } from '@/lib/api';
import { requireMember } from '@/lib/auth';

export const GET = handler(async () => {
  const me = await requireMember();
  return { entry: await music.get(me.id) };
});

export const PUT = handler(async (req) => {
  const me = await requireMember();
  const body = await readBody(req, musicSchema);
  // Las fichas van alineadas con los textos: se filtran juntas.
  const artists = body.topArtists.map((t, i) => ({ t, m: body.artistsMedia?.[i] ?? null })).filter((x) => x.t);
  const songs = body.topSongs.map((t, i) => ({ t, m: body.songsMedia?.[i] ?? null })).filter((x) => x.t);
  if (artists.some((x) => x.m && x.m.kind !== 'artist') || songs.some((x) => x.m && x.m.kind !== 'track')) {
    throw new ApiError(400, 'Ficha de música inválida');
  }
  await music.upsert(me.id, {
    minutes: body.minutes,
    topArtists: artists.map((x) => x.t),
    topSongs: songs.map((x) => x.t),
    artistsMedia: artists.map((x) => x.m),
    songsMedia: songs.map((x) => x.m),
    topGenre: body.topGenre,
    note: body.note,
  });
  return { ok: true };
});
