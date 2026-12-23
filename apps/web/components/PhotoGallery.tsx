'use client';

import { useRef, useState } from 'react';
import { cropImage, uploadImage } from '@/lib/image';
import { useCropper } from './ImageCropper';

/**
 * Galería de fotos de un integrante: agregar varias de una vez y borrar.
 * En la app y en la fiesta se muestra una al azar.
 */
export function PhotoGallery({
  photos,
  max,
  onAdd,
  onRemove,
  hint = 'Puedes elegir varias a la vez. Donde aparezca tu foto se mostrará una al azar.',
}: {
  photos: { id: number; url: string }[];
  max: number;
  onAdd: (url: string) => Promise<void>;
  onRemove: (id: number) => Promise<void>;
  hint?: string;
}) {
  const input = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const left = max - photos.length;
  const { crop, element: cropper } = useCropper();

  async function pick(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const list = Array.from(files).slice(0, left);
    try {
      for (let i = 0; i < list.length; i++) {
        // Cada foto se recorta antes de subirla (cancelar = saltarse esa foto)
        const file = list[i]!;
        const r = await crop(file, { aspect: 1, round: true });
        if (!r) continue;
        setBusy(list.length > 1 ? `Subiendo ${i + 1} de ${list.length}…` : 'Subiendo…');
        await onAdd(await uploadImage(r === 'original' ? file : await cropImage(file, r.rect, 1024), 1024));
        setBusy(null);
      }
      if (files.length > left) setError(`Solo caben ${max} fotos; se subieron las primeras ${list.length}.`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
      if (input.current) input.current.value = '';
    }
  }

  async function remove(id: number) {
    if (!confirm('¿Quitar esta foto?')) return;
    setError(null);
    try {
      await onRemove(id);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {photos.map((p) => (
          <div key={p.id} className="relative aspect-square overflow-hidden rounded-[14px] bg-white/10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt="" loading="lazy" className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => remove(p.id)}
              className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-[8px] bg-black/75 text-sm font-black"
              aria-label="Quitar foto"
            >
              ✕
            </button>
          </div>
        ))}
        {left > 0 && (
          <button
            type="button"
            disabled={!!busy}
            onClick={() => input.current?.click()}
            className="fw-b-secondary flex aspect-square flex-col items-center justify-center gap-1 rounded-[14px] p-2 text-center text-xs font-bold disabled:opacity-60"
          >
            {busy ? (
              <>
                <span className="h-6 w-6 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                <span>{busy}</span>
              </>
            ) : (
              <>
                <span className="text-3xl leading-none">+</span>
                <span>Agregar fotos</span>
              </>
            )}
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => pick(e.target.files)} />
      {cropper}
      <p className="text-xs text-white/45">
        {photos.length} de {max}. {hint}
      </p>
      {error && <p className="text-sm text-red-300">{error}</p>}
    </div>
  );
}
