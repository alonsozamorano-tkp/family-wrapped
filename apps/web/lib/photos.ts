import { members } from '@fw/db';
import { isOwnImageUrl } from '@fw/shared';
import { ApiError } from './api';

export async function addMemberPhoto(memberId: number, url: string) {
  if (!isOwnImageUrl(url)) throw new ApiError(400, 'Sube la foto desde la app');
  const ok = await members.addPhoto(memberId, url);
  if (!ok) {
    const list = await members.photos(memberId);
    if (list.length >= members.MAX_PHOTOS) throw new ApiError(400, `Máximo ${members.MAX_PHOTOS} fotos por persona`);
  }
  return members.photos(memberId);
}

export function photoIdParam(req: Request) {
  const id = Number(new URL(req.url).searchParams.get('id'));
  if (!Number.isInteger(id) || id <= 0) throw new ApiError(400, 'Falta el id de la foto');
  return id;
}
