import { defaultPhotos, type DefaultPhotoKind } from '@fw/db';
import { addPhotoSchema } from '@fw/shared';
import { ApiError, handler, readBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { photoIdParam } from '@/lib/photos';

/** Fotos predeterminadas: ?kind=family (Premios) o ?kind=numbers (Mis números del 2026). */
function kindOf(req: Request): DefaultPhotoKind {
  const k = new URL(req.url).searchParams.get('kind') ?? 'family';
  if (k !== 'family' && k !== 'numbers' && k !== 'timeline' && k !== 'kitty' && k !== 'claude') throw new ApiError(400, 'Tipo de foto inválido');
  return k;
}

export const GET = handler(async (req) => {
  await requireAdmin();
  return { photos: await defaultPhotos.list(kindOf(req)) };
});

export const POST = handler(async (req) => {
  await requireAdmin();
  const kind = kindOf(req);
  const { url } = await readBody(req, addPhotoSchema);
  await defaultPhotos.add(kind, url);
  return { photos: await defaultPhotos.list(kind) };
});

export const DELETE = handler(async (req) => {
  await requireAdmin();
  const kind = kindOf(req);
  await defaultPhotos.remove(photoIdParam(req));
  return { photos: await defaultPhotos.list(kind) };
});
