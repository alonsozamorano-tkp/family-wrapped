import { members } from '@fw/db';
import { addPhotoSchema } from '@fw/shared';
import { handler, idParam, readBody, type IdCtx } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { addMemberPhoto, photoIdParam } from '@/lib/photos';

export const POST = handler(async (req, ctx: IdCtx) => {
  await requireAdmin();
  const { url } = await readBody(req, addPhotoSchema);
  return { photos: await addMemberPhoto(await idParam(ctx), url) };
});

export const DELETE = handler(async (req, ctx: IdCtx) => {
  await requireAdmin();
  const id = await idParam(ctx);
  await members.removePhoto(id, photoIdParam(req));
  return { photos: await members.photos(id) };
});
