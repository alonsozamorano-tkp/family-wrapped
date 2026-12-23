import { timeline } from '@fw/db';
import { isOwnImageUrl, timelineEventSchema } from '@fw/shared';
import { ApiError, handler, readBody } from '@/lib/api';
import { requireMember } from '@/lib/auth';
import { eventsFor } from '@/lib/timeline';

/** Línea del año: todos los eventos (ordenados por fecha). */
export const GET = handler(async () => {
  const me = await requireMember();
  return { events: await eventsFor(me.id) };
});

/** Registrar un evento (nombre, fecha y foto). */
export const POST = handler(async (req) => {
  const me = await requireMember();
  const b = await readBody(req, timelineEventSchema);
  if (!isOwnImageUrl(b.photoUrl)) throw new ApiError(400, 'Sube la foto desde la app');
  const id = await timeline.create({ memberId: me.id, title: b.title, date: b.date, photoUrl: b.photoUrl });
  return { id };
});
