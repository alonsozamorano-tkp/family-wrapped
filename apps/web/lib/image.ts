'use client';

/**
 * Achica la foto en el celular antes de subirla (máx. `max` px por lado) y la convierte a WebP
 * (o JPEG si el navegador no sabe hacer WebP). Una foto de 4 MB queda en ~150 KB.
 */
export async function compressImage(file: File, max = 1024, quality = 0.82): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('Ese archivo no es una imagen');
  const source = await loadBitmap(file);
  const scale = Math.min(1, max / Math.max(source.width, source.height));
  const w = Math.max(1, Math.round(source.width * scale));
  const h = Math.max(1, Math.round(source.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Tu navegador no pudo procesar la imagen');
  ctx.drawImage(source.image, 0, 0, w, h);
  source.close();

  const toBlob = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  const webp = await toBlob('image/webp');
  if (webp && webp.type === 'image/webp') return webp;
  const jpeg = await toBlob('image/jpeg');
  if (!jpeg) throw new Error('No se pudo comprimir la imagen');
  return jpeg;
}

export async function loadBitmap(file: File): Promise<{ image: CanvasImageSource; width: number; height: number; close: () => void }> {
  // createImageBitmap respeta la rotación de las fotos del celular (EXIF).
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { image: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {
      /* algunos navegadores no soportan el formato: probamos con <img> */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('No se pudo leer la imagen (prueba con JPG o PNG)'));
      el.src = url;
    });
    return { image: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}

/** Recorte en proporciones de la foto (0 a 1): x, y, ancho y alto. */
export type CropRect = { x: number; y: number; w: number; h: number };

/** Recorta (y achica a máx. `max` px por lado) y convierte a WebP/JPEG. */
export async function cropImage(file: File, rect: CropRect, max = 1024, quality = 0.82): Promise<Blob> {
  const source = await loadBitmap(file);
  const sx = Math.max(0, rect.x * source.width);
  const sy = Math.max(0, rect.y * source.height);
  const sw = Math.min(source.width - sx, rect.w * source.width);
  const sh = Math.min(source.height - sy, rect.h * source.height);
  const scale = Math.min(1, max / Math.max(sw, sh));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(sw * scale));
  canvas.height = Math.max(1, Math.round(sh * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Tu navegador no pudo procesar la imagen');
  ctx.drawImage(source.image, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  source.close();
  const toBlob = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  const webp = await toBlob('image/webp');
  if (webp && webp.type === 'image/webp') return webp;
  const jpeg = await toBlob('image/jpeg');
  if (!jpeg) throw new Error('No se pudo recortar la imagen');
  return jpeg;
}

/** Comprime y sube una imagen (o un recorte ya hecho). Devuelve su URL pública. */
export async function uploadImage(file: File | Blob, max = 1024): Promise<string> {
  const blob = file instanceof File ? await compressImage(file, max) : file;
  const res = await fetch('/api/images', { method: 'POST', headers: { 'content-type': blob.type }, body: blob });
  const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !data.url) throw new Error(data.error ?? `Error ${res.status} al subir la imagen`);
  return data.url;
}
