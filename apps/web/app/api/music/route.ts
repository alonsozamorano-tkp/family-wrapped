import { music } from '@fw/db';
import { musicSchema } from '@fw/shared';
import { handler, readBody } from '@/lib/api';
import { requireMember } from '@/lib/auth';

export const GET = handler(async () => {
  const me = await requireMember();
  return { entry: await music.get(me.id) };
});

export const PUT = handler(async (req) => {
  const me = await requireMember();
  const body = await readBody(req, musicSchema);
  await music.upsert(me.id, {
    minutes: body.minutes,
    topArtists: body.topArtists.filter(Boolean),
    topSongs: body.topSongs.filter(Boolean),
    topGenre: body.topGenre,
    note: body.note,
  });
  return { ok: true };
});
