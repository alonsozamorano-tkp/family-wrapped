import { MEDIA_KINDS, type MediaKind } from '@fw/shared';
import { ApiError, handler } from '@/lib/api';
import { requireMember } from '@/lib/auth';
import { suggestMedia } from '@/lib/media';

/** Recomendaciones del 2026 para nominar con un toque (solo integrantes con sesión). */
export const GET = handler(async (req) => {
  await requireMember();
  const kind = new URL(req.url).searchParams.get('kind') as MediaKind;
  if (!MEDIA_KINDS.includes(kind)) throw new ApiError(400, 'Tipo inválido');
  return { items: await suggestMedia(kind) };
});
