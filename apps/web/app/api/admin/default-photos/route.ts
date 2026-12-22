import { defaultPhotos } from '@fw/db';
import { addPhotoSchema } from '@fw/shared';
import { handler, readBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { photoIdParam } from '@/lib/photos';

/** Fotos de la familia para las portadas (ej. tarjeta "Premios" del inicio). */
export const GET = handler(async () => {
  await requireAdmin();
  return { photos: await defaultPhotos.list() };
});

export const POST = handler(async (req) => {
  await requireAdmin();
  const { url } = await readBody(req, addPhotoSchema);
  await defaultPhotos.add(url);
  return { photos: await defaultPhotos.list() };
});

export const DELETE = handler(async (req) => {
  await requireAdmin();
  await defaultPhotos.remove(photoIdParam(req));
  return { photos: await defaultPhotos.list() };
});
