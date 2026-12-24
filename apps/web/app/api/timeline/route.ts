import { seen, timeline } from '@fw/db';
import { isOwnImageUrl, timelineEventSchema } from '@fw/shared';
import { ApiError, handler, readBody } from '@/lib/api';
import { requireMember } from '@/lib/auth';
import { eventsFor, ideasFor } from '@/lib/timeline';

/** Nuestro 2026: todos los eventos (ordenados por fecha) y las ideas que me faltan. */
export const GET = handler(async () => {
  const me = await requireMember();
  const [events] = await Promise.all([eventsFor(me.id), seen.touch(me.id, 'timeline')]);
  return { events, ideas: await ideasFor(me.id, me.name, events) };
});

/** Registrar un evento (nombre, fecha y foto). */
export const POST = handler(async (req) => {
  const me = await requireMember();
  const b = await readBody(req, timelineEventSchema);
  if (!isOwnImageUrl(b.photoUrl)) throw new ApiError(400, 'Sube la foto desde la app');
  const id = await timeline.create({ memberId: me.id, title: b.title, date: b.date, photoUrl: b.photoUrl });
  return { id };
});
