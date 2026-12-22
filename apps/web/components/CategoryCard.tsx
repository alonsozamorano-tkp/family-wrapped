import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/components/ui';

/** Los cuatro degradados opacos del estilo elegido (se alternan por categoría). */
export const CARD_GRADIENTS = ['fw-g0', 'fw-g1', 'fw-g2', 'fw-g3'] as const;
export const gradientFor = (n: number) => CARD_GRADIENTS[Math.abs(n) % CARD_GRADIENTS.length];

/** Etiqueta negra con borde degradado verde (mismo borde que los botones). */
export function TitleLabel({ children, size = 'sm', className }: { children: ReactNode; size?: 'sm' | 'lg'; className?: string }) {
  return (
    <span
      className={cn(
        'fw-label',
        size === 'sm' ? 'rounded-[10px] px-2.5 py-1.5 text-sm' : 'rounded-[14px] px-3.5 py-2 text-lg',
        className,
      )}
    >
      <span className="line-clamp-3">{children}</span>
    </span>
  );
}

/**
 * Tarjeta de categoría: fondo de color con movimiento suave, foto de un candidato a la derecha
 * cortada en diagonal y sobresaliendo por arriba, y el título en una etiqueta que asoma por la izquierda.
 */
export function CategoryCard({
  href,
  title,
  coverUrl,
  gradientIndex,
  topLeft,
  topRight,
  dimmed,
}: {
  href: string;
  title: string;
  coverUrl: string | null;
  gradientIndex: number;
  topLeft?: ReactNode;
  topRight?: ReactNode;
  dimmed?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        'fw-bgmove relative mt-3.5 block aspect-square rounded-[20px] transition active:scale-95',
        gradientFor(gradientIndex),
        dimmed && 'opacity-60 saturate-50',
      )}
    >
      {/* Foto: sobresale 14px por arriba y llega hasta el borde derecho */}
      <span
        className="absolute -top-3.5 bottom-0 right-0 w-[74%] overflow-hidden rounded-r-[20px] bg-[#8A8A8A]"
        style={{ clipPath: 'polygon(30% 0,100% 0,100% 100%,0 100%)' }}
      >
        {coverUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={coverUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
        )}
      </span>
      {topLeft && <span className="absolute left-2.5 top-2.5 flex flex-col items-start gap-1">{topLeft}</span>}
      {topRight && <span className="absolute right-2.5 top-0 flex flex-col items-end gap-1">{topRight}</span>}
      {/* Título: asoma 10px por la izquierda */}
      <span className="absolute -left-2.5 bottom-3 right-3 flex">
        <TitleLabel>{title}</TitleLabel>
      </span>
    </Link>
  );
}
