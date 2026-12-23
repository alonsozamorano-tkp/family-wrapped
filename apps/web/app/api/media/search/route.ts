import { MEDIA_KINDS, type MediaKind } from '@fw/shared';
import { ApiError, handler } from '@/lib/api';
import { requireMember } from '@/lib/auth';
import { searchMedia } from '@/lib/media';

/** Buscar canciones, artistas, películas, series o juegos (solo integrantes con sesión). */
export const GET = handler(async (req) => {
  await requireMember();
  const url = new URL(req.url);
  const kind = url.searchParams.get('kind') as MediaKind;
  if (!MEDIA_KINDS.includes(kind)) throw new ApiError(400, 'Tipo de búsqueda inválido');
  return { items: await searchMedia(kind, url.searchParams.get('q') ?? '') };
});
