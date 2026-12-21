// Subida de imágenes a Supabase Storage usando su API REST (sin librerías extra).
import { ApiError } from './api';

export const BUCKET = 'images';
const MAX_BYTES = 2 * 1024 * 1024;
const MIMES = ['image/jpeg', 'image/png', 'image/webp'];

function config() {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, '');
  const key = (process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY)?.trim();
  if (!url || !key) throw new ApiError(500, 'Faltan SUPABASE_URL y SUPABASE_SECRET_KEY en las variables de Vercel');
  return { url, key };
}

/** Las claves nuevas (sb_secret_…) van en "apikey"; las antiguas (JWT) también en Authorization. */
function authHeaders(key: string): Record<string, string> {
  return key.startsWith('eyJ') ? { apikey: key, authorization: `Bearer ${key}` } : { apikey: key };
}

export function publicUrl(path: string) {
  return `${config().url}/storage/v1/object/public/${BUCKET}/${path}`;
}

let bucketReady = false;

/** Crea el bucket público "images" la primera vez (si ya existe, no hace nada). */
async function ensureBucket() {
  if (bucketReady) return;
  const { url, key } = config();
  const res = await fetch(`${url}/storage/v1/bucket/${BUCKET}`, { headers: authHeaders(key), cache: 'no-store' });
  if (!res.ok) {
    const created = await fetch(`${url}/storage/v1/bucket`, {
      method: 'POST',
      headers: { ...authHeaders(key), 'content-type': 'application/json' },
      body: JSON.stringify({ id: BUCKET, name: BUCKET, public: true, file_size_limit: MAX_BYTES, allowed_mime_types: MIMES }),
    });
    if (!created.ok && created.status !== 409) {
      const text = await created.text();
      if (!/already exists/i.test(text)) throw new ApiError(502, `No se pudo crear el bucket de imágenes: ${text.slice(0, 200)}`);
    }
  }
  bucketReady = true;
}

async function put(path: string, data: Buffer, mime: string) {
  const { url, key } = config();
  return fetch(`${url}/storage/v1/object/${BUCKET}/${path}`, {
    method: 'POST',
    headers: { ...authHeaders(key), 'content-type': mime, 'cache-control': '31536000', 'x-upsert': 'false' },
    body: new Uint8Array(data),
  });
}

/** Sube los bytes y devuelve la URL pública. */
export async function uploadImage(path: string, data: Buffer, mime: string): Promise<string> {
  await ensureBucket();
  let res = await put(path, data, mime);
  if (!res.ok && (res.status === 404 || res.status === 400)) {
    // Puede que el bucket se haya borrado: lo creamos de nuevo y reintentamos una vez.
    bucketReady = false;
    await ensureBucket();
    res = await put(path, data, mime);
  }
  if (!res.ok) {
    const text = await res.text();
    if (res.status === 401 || res.status === 403) throw new ApiError(502, 'Supabase rechazó la clave: revisa SUPABASE_SECRET_KEY en Vercel');
    throw new ApiError(502, `No se pudo subir la imagen: ${text.slice(0, 200)}`);
  }
  return publicUrl(path);
}

export const IMAGE_LIMITS = { maxBytes: MAX_BYTES, mimes: MIMES };
