'use client';

import { Confetti } from './FinalShow';

const TILTS = [-6, 4, -3, 7, -5, 3, -8, 5];

/** Collage de fotos que flotan suavemente (polaroids). */
function FloatingCollage({ photos }: { photos: string[] }) {
  const list = photos.slice(0, 8);
  const n = list.length;
  const rows = n <= 3 ? 1 : 2;
  const perRow = Math.ceil(n / rows);
  const size = rows === 1 ? (n === 1 ? 30 : n === 2 ? 26 : 22) : 17; // vw
  return (
    <div className="relative h-[62vh] w-full">
      {list.map((src, i) => {
        const row = Math.floor(i / perRow);
        const col = i % perRow;
        const inRow = row === rows - 1 ? n - perRow * (rows - 1) : perRow;
        const left = 50 + (col - (inRow - 1) / 2) * size * 1.02;
        const top = rows === 1 ? 50 : 27 + row * 46;
        return (
          <div
            key={src + i}
            className="absolute"
            style={{ left: `${left}%`, top: `${top}%`, width: `${size}vw`, transform: 'translate(-50%, -50%)', zIndex: 10 + i }}
          >
            <div className="anim-pop" style={{ animationDelay: `${0.4 + i * 0.35}s` }}>
              <div
                className="fw-collage"
                style={{ ['--tilt' as string]: `${TILTS[i % TILTS.length]}deg`, animationDuration: `${7 + (i % 3) * 1.5}s`, animationDelay: `${-i * 1.7}s` }}
              >
                <div className="rounded-[10px] bg-white p-2.5 pb-6 shadow-[0_24px_60px_rgba(0,0,0,0.7)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" className="aspect-square w-full rounded-[4px] object-cover" />
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Tele: dedicatoria a Kitty. Tranquila, sin confeti: fotos flotando y un mensaje. */
export function KittyScreen({ photos, title, text }: { photos: string[]; title: string; text: string }) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center gap-6 overflow-hidden bg-[radial-gradient(ellipse_at_center,#1d1430_0%,#0a0710_70%)] p-10 text-center">
      {/* Huellitas que suben despacio */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {Array.from({ length: 14 }, (_, i) => (
          <span
            key={i}
            className="fw-paw absolute text-3xl opacity-0"
            style={{ left: `${(i * 37) % 100}%`, animationDelay: `${i * 1.3}s`, animationDuration: `${12 + (i % 4) * 3}s` }}
          >
            🐾
          </span>
        ))}
      </div>
      {photos.length > 0 && <FloatingCollage photos={photos} />}
      <div className="anim-rise z-20 max-w-5xl space-y-4" style={{ animationDelay: '1.2s' }}>
        <h1 className="text-7xl font-black text-[#F7D6E6]">{title}</h1>
        <p className="whitespace-pre-line text-3xl font-semibold leading-snug text-white/85">{text}</p>
      </div>
    </div>
  );
}

/** Tele: volvemos a la fiesta después del momento emotivo. */
export function BackScreen({ title, text }: { title: string; text: string }) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center gap-8 overflow-hidden p-12 text-center">
      <Confetti />
      <span className="anim-pop z-10 text-9xl">🎉</span>
      <h1 className="anim-pop fw-title z-10 max-w-[90vw] text-8xl font-black leading-tight" style={{ animationDelay: '0.3s' }}>
        {title}
      </h1>
      <p className="anim-rise z-10 max-w-5xl whitespace-pre-line text-4xl font-bold leading-snug text-white/85" style={{ animationDelay: '0.9s' }}>
        {text}
      </p>
    </div>
  );
}
