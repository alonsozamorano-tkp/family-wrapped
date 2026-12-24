'use client';

import { useRef, useState } from 'react';
import { cropImage, uploadImage } from '@/lib/image';
import { useCropper } from './ImageCropper';
import { cn } from './ui';

/**
 * Botón para subir una foto (desde la galería o la cámara del celular), con vista previa.
 * Se comprime antes de subir. `onChange` recibe la URL pública, o null al quitarla.
 */
export function ImageUpload({
  value,
  onChange,
  label = '📷 Subir foto',
  shape = 'square',
  size = 96,
  max = 1024,
  disabled = false,
  className,
  aspect,
  variant = 'button',
}: {
  value: string | null;
  onChange: (url: string | null) => void;
  label?: string;
  shape?: 'square' | 'circle';
  size?: number;
  max?: number;
  disabled?: boolean;
  className?: string;
  /** forma sugerida del recorte (1 = cuadrada, 4/3 = horizontal…) */
  aspect?: number;
  /** "tile": igual que las fotos del perfil (cuadro grande con + Agregar foto) */
  variant?: 'button' | 'tile';
}) {
  const { crop, element: cropper } = useCropper();
  const input = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pick(file: File | undefined) {
    if (!file) return;
    if (input.current) input.current.value = '';
    // Primero se recorta (o se sube tal cual); si cancela, no se sube nada.
    const r = await crop(file, { aspect: aspect ?? 1, round: shape === 'circle' });
    if (!r) return;
    setBusy(true);
    setError(null);
    try {
      onChange(await uploadImage(r === 'original' ? file : await cropImage(file, r.rect, max), max));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  // `multiple` hace que Android abra el selector de fotos nuevo (con Google Fotos), como en el perfil.
  // Se usa solo la primera foto elegida.
  const fileInput = (
    <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
  );

  if (variant === 'tile') {
    return (
      <div className={cn('space-y-2', className)}>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {value ? (
            <div className="relative aspect-square overflow-hidden rounded-[14px] bg-white/10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={value} alt="" className="h-full w-full object-cover" />
              {!disabled && !busy && (
                <button
                  type="button"
                  onClick={() => onChange(null)}
                  className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-[8px] bg-black/75 text-sm font-black"
                  aria-label="Quitar foto"
                >
                  ✕
                </button>
              )}
            </div>
          ) : null}
          <button
            type="button"
            disabled={disabled || busy}
            onClick={() => input.current?.click()}
            className="fw-b-secondary flex aspect-square flex-col items-center justify-center gap-1 rounded-[14px] p-2 text-center text-xs font-bold disabled:opacity-60"
          >
            {busy ? (
              <>
                <span className="h-6 w-6 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                <span>Subiendo…</span>
              </>
            ) : (
              <>
                <span className="text-3xl leading-none">{value ? '↻' : '+'}</span>
                <span>{value ? 'Cambiar foto' : 'Agregar foto'}</span>
              </>
            )}
          </button>
        </div>
        {error && <p className="text-sm text-red-300">{error}</p>}
        {fileInput}
        {cropper}
      </div>
    );
  }

  const radius = shape === 'circle' ? 'rounded-full' : 'rounded-2xl';
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <button
        type="button"
        disabled={disabled || busy}
        onClick={() => input.current?.click()}
        className={cn('relative flex shrink-0 items-center justify-center overflow-hidden bg-white/10 text-3xl transition active:scale-95', radius)}
        style={{ width: size, height: size }}
        aria-label={label}
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="opacity-60">📷</span>
        )}
        {busy && (
          <span className="absolute inset-0 flex items-center justify-center bg-black/60">
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-white/30 border-t-white" />
          </span>
        )}
      </button>
      <div className="min-w-0 space-y-1">
        <button
          type="button"
          disabled={disabled || busy}
          onClick={() => input.current?.click()}
          className="fw-b-secondary rounded-[14px] px-4 py-2 text-sm font-bold transition disabled:opacity-40"
        >
          {busy ? 'Subiendo…' : value ? 'Cambiar foto' : label}
        </button>
        {value && !busy && !disabled && (
          <button type="button" onClick={() => onChange(null)} className="block text-xs text-white/50 underline">
            Quitar
          </button>
        )}
        {error && <p className="text-xs text-red-300">{error}</p>}
      </div>
      {fileInput}
      {cropper}
    </div>
  );
}
