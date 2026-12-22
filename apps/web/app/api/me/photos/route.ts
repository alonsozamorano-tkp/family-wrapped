import { members } from '@fw/db';
import { addPhotoSchema } from '@fw/shared';
import { handler, readBody } from '@/lib/api';
import { requireMember } from '@/lib/auth';
import { addMemberPhoto, photoIdParam } from '@/lib/photos';

/** Mis fotos: en la app y la fiesta se muestra una al azar. */
export const GET = handler(async () => {
  const me = await requireMember();
  return { photos: await members.photos(me.id), max: members.MAX_PHOTOS };
});

export const POST = handler(async (req) => {
  const me = await requireMember();
  const { url } = await readBody(req, addPhotoSchema);
  return { photos: await addMemberPhoto(me.id, url), max: members.MAX_PHOTOS };
});

export const DELETE = handler(async (req) => {
  const me = await requireMember();
  await members.removePhoto(me.id, photoIdParam(req));
  return { photos: await members.photos(me.id), max: members.MAX_PHOTOS };
});
