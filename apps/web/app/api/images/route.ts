import { randomBytes } from 'node:crypto';
import { images } from '@fw/db';
import { ApiError, handler } from '@/lib/api';
import { getSessionMember, isAdmin } from '@/lib/auth';
import { IMAGE_LIMITS, uploadImage } from '@/lib/storage';

const PER_HOUR = 60;
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

/** Detecta el formato real mirando los primeros bytes (no confiamos en el content-type). */
function sniff(b: Buffer): string | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.length > 12 && b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return null;
}

/**
 * Sube una imagen a Supabase Storage. Cuerpo: los bytes (JPEG, PNG o WebP), ya comprimidos en el celular.
 * Responde { url } con la dirección pública para guardar donde corresponda.
 */
export const maxDuration = 60;

export const POST = handler(async (req) => {
  const [me, admin] = await Promise.all([getSessionMember(), isAdmin()]);
  if (!me && !admin) throw new ApiError(401, 'Tienes que entrar de nuevo');

  const tooBig = 'La imagen es muy pesada (máx. 2 MB)';
  if (Number(req.headers.get('content-length') ?? 0) > IMAGE_LIMITS.maxBytes) throw new ApiError(413, tooBig);
  const data = Buffer.from(await req.arrayBuffer());
  if (data.length === 0) throw new ApiError(400, 'No llegó ninguna imagen');
  if (data.length > IMAGE_LIMITS.maxBytes) throw new ApiError(413, tooBig);
  const mime = sniff(data);
  if (!mime) throw new ApiError(400, 'Formato no soportado: usa JPG, PNG o WebP');

  if (me && !admin && (await images.recentCount(me.id)) >= PER_HOUR) {
    throw new ApiError(429, 'Subiste muchas imágenes seguidas. Espera un rato.');
  }

  const id = randomBytes(12).toString('base64url');
  const path = `${me && !admin ? `m${me.id}` : 'admin'}/${id}.${EXT[mime]}`;
  const url = await uploadImage(path, data, mime);
  await images.record({ id, memberId: admin ? null : (me?.id ?? null), path, url, mime, bytes: data.length });
  return { url };
}, { timeoutMs: 45_000 });
