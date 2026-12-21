import { members } from '@fw/db';
import { isOwnImageUrl, myPhotoSchema } from '@fw/shared';
import { ApiError, handler, readBody } from '@/lib/api';
import { requireMember } from '@/lib/auth';

/** Cambia (o quita, con null) mi foto de perfil. */
export const PUT = handler(async (req) => {
  const me = await requireMember();
  const { photoUrl } = await readBody(req, myPhotoSchema);
  if (photoUrl && !isOwnImageUrl(photoUrl)) throw new ApiError(400, 'Sube la foto desde la app');
  await members.setPhoto(me.id, photoUrl || null);
  return { ok: true };
});
