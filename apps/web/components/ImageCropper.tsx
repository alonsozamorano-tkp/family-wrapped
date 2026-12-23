'use client';

import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import type { CropRect } from '@/lib/image';
import { Button, cn } from './ui';

export type CropResult = { rect: CropRect } | 'original' | null;

const ASPECTS: { label: string; value: number | 'original' }[] = [
  { label: 'Cuadrada', value: 1 },
  { label: 'Horizontal', value: 4 / 3 },
  { label: 'Vertical', value: 3 / 4 },
  { label: 'Original', value: 'original' },
];
const MAX_ZOOM = 5;

/**
 * Recortar una foto antes de subirla: se arrastra para mover, se pellizca (o se usa la barra)
 * para acercar, y se elige la forma. Devuelve el recorte en proporciones de la foto.
 */
export function ImageCropper({
  file,
  aspect: initialAspect = 1,
  round = false,
  onDone,
}: {
  file: File;
  aspect?: number;
  /** muestra una guía redonda (fotos de perfil) */
  round?: boolean;
  onDone: (r: CropResult) => void;
}) {
  const [url] = useState(() => URL.createObjectURL(file));
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [aspectSel, setAspectSel] = useState<number | 'original'>(initialAspect);
  const [zoom, setZoom] = useState(1);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const [view, setView] = useState({ w: 360, h: 600 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);

  useEffect(() => {
    const measure = () => setView({ w: Math.min(window.innerWidth - 32, 440), h: window.innerHeight * 0.55 });
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const aspect = aspectSel === 'original' ? (natural ? natural.w / natural.h : 1) : aspectSel;
  // Marco del recorte (cabe en pantalla)
  let W = view.w;
  let H = W / aspect;
  if (H > view.h) {
    H = view.h;
    W = H * aspect;
  }
  const base = natural ? Math.max(W / natural.w, H / natural.h) : 1;
  const s = base * zoom;
  const dw = natural ? natural.w * s : W;
  const dh = natural ? natural.h * s : H;

  const clamp = useCallback(
    (p: { x: number; y: number }, dW = dw, dH = dh) => ({
      x: Math.max(-(dW - W) / 2, Math.min((dW - W) / 2, p.x)),
      y: Math.max(-(dH - H) / 2, Math.min((dH - H) / 2, p.y)),
    }),
    [dw, dh, W, H],
  );

  // Al cambiar forma o zoom, que la foto siga cubriendo el marco
  useEffect(() => {
    setOff((o) => clamp(o));
  }, [clamp]);

  function setZoomClamped(z: number) {
    const nz = Math.max(1, Math.min(MAX_ZOOM, z));
    setZoom(nz);
    if (natural) {
      const ns = base * nz;
      setOff((o) => clamp({ x: (o.x * nz) / zoom, y: (o.y * nz) / zoom }, natural.w * ns, natural.h * ns));
    }
  }

  function onDown(e: RPointerEvent<HTMLDivElement>) {
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(a!.x - b!.x, a!.y - b!.y), zoom };
    }
  }
  function onMove(e: RPointerEvent<HTMLDivElement>) {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, cur);
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      setZoomClamped((pinch.current.zoom * dist) / pinch.current.dist);
    } else if (pointers.current.size === 1) {
      setOff((o) => clamp({ x: o.x + cur.x - prev.x, y: o.y + cur.y - prev.y }));
    }
  }
  function onUp(e: RPointerEvent<HTMLDivElement>) {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  }

  function done() {
    if (!natural) return;
    onDone({
      rect: {
        x: (dw / 2 - off.x - W / 2) / dw,
        y: (dh / 2 - off.y - H / 2) / dh,
        w: W / dw,
        h: H / dh,
      },
    });
  }

  return (
    <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-4 bg-black/90 p-4 backdrop-blur" onClick={(e) => e.stopPropagation()}>
      <p className="text-lg font-black">Recorta tu foto</p>
      <div
        className="relative touch-none select-none overflow-hidden rounded-[18px] bg-white/5"
        style={{ width: W, height: H, cursor: 'grab' }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onWheel={(e) => setZoomClamped(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08))}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt=""
          draggable={false}
          onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          className="pointer-events-none absolute max-w-none"
          style={{ width: dw, height: dh, left: W / 2 + off.x - dw / 2, top: H / 2 + off.y - dh / 2 }}
        />
        {/* Guías: tercios, y círculo para fotos de perfil */}
        <div className="pointer-events-none absolute inset-0 border-2 border-white/80" style={{ borderRadius: 18 }} />
        <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} className="border border-white/15" />
          ))}
        </div>
        {round && aspect === 1 && <div className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] ring-2 ring-white/70" />}
      </div>

      <div className="flex w-full max-w-[440px] items-center gap-3">
        <span className="text-sm text-white/60">−</span>
        <input
          type="range"
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={zoom}
          onChange={(e) => setZoomClamped(Number(e.target.value))}
          className="flex-1 accent-[#1ED760]"
          aria-label="Acercar"
        />
        <span className="text-sm text-white/60">+</span>
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        {ASPECTS.map((a) => (
          <button
            key={a.label}
            type="button"
            onClick={() => setAspectSel(a.value)}
            className={cn('rounded-full px-3 py-1.5 text-xs font-bold', aspectSel === a.value ? 'bg-[#1ED760] text-black' : 'bg-white/10 text-white/80')}
          >
            {a.label}
          </button>
        ))}
      </div>
      <p className="text-xs text-white/45">Arrastra para mover · pellizca o usa la barra para acercar</p>

      <div className="flex w-full max-w-[440px] gap-2">
        <Button variant="secondary" className="flex-1" onClick={() => onDone(null)}>
          Cancelar
        </Button>
        <Button className="flex-1" disabled={!natural} onClick={done}>
          Usar foto
        </Button>
      </div>
      <button type="button" className="text-xs font-semibold text-white/50 underline" onClick={() => onDone('original')}>
        Subir sin recortar
      </button>
    </div>
  );
}

/** Abre el recortador y espera la respuesta: `const r = await crop(file)`. */
export function useCropper() {
  const [job, setJob] = useState<{ file: File; aspect?: number; round?: boolean; resolve: (r: CropResult) => void } | null>(null);
  const crop = useCallback(
    (file: File, opts: { aspect?: number; round?: boolean } = {}) => new Promise<CropResult>((resolve) => setJob({ file, ...opts, resolve })),
    [],
  );
  // En un portal: así queda sobre todo, aunque se abra desde una hoja con animación.
  const element = job ? createPortal(
    <ImageCropper
      key={job.file.name + job.file.size + job.file.lastModified}
      file={job.file}
      aspect={job.aspect}
      round={job.round}
      onDone={(r) => {
        setJob(null);
        job.resolve(r);
      }}
    />,
    document.body,
  ) : null;
  return { crop, element };
}
