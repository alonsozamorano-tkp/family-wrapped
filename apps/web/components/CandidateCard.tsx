import type { MouseEvent, ReactNode } from 'react';
import type { OptionItem } from '@fw/shared';
import { gradientFor, TitleLabel } from '@/components/CategoryCard';
import { cn } from '@/components/ui';

type Candidate = Pick<OptionItem, 'id' | 'label' | 'description' | 'imageUrl' | 'memberId' | 'memberEmoji' | 'memberPhoto'>;

/** Foto del candidato (integrante o cosa nominada); si no hay, el emoji o nada. */
function picture(o: Candidate) {
  return o.imageUrl ?? o.memberPhoto ?? null;
}

/**
 * Tarjeta de candidato: mismo lenguaje que las de categoría (fondo de color con movimiento,
 * foto cortada en diagonal que asoma por arriba, nombre en etiqueta negra), pero más alta,
 * con la foto en la parte de arriba y espacio abajo para las acciones.
 */
export function CandidateCard({
  option,
  big = false,
  badges,
  children,
  highlighted = false,
  onOpen,
}: {
  option: Candidate;
  big?: boolean;
  badges?: ReactNode;
  /** Botones o texto que van al pie de la tarjeta. */
  children?: ReactNode;
  highlighted?: boolean;
  /** Al tocar la tarjeta (fuera de sus botones): abre la vista grande. */
  onOpen?: () => void;
}) {
  const pic = picture(option);
  return (
    <div
      className={cn('rounded-[22px] p-[3px]', highlighted ? 'fw-anim-border' : 'bg-transparent', big ? 'mt-5' : 'mt-4', onOpen && 'cursor-pointer')}
      onClick={onOpen ? (e: MouseEvent) => {
        if (!(e.target as HTMLElement).closest('button, a, input, select, textarea, label, [role="button"]')) onOpen();
      } : undefined}
    >
      <div className={cn('fw-bgmove relative flex flex-col rounded-[20px]', gradientFor(option.id + 1))}>
        {/* Foto: de lado a lado arriba, cortada en diagonal por abajo, asomando por arriba */}
        <div className={cn('relative', big ? 'h-44' : 'h-32')}>
          <span
            className="absolute -top-4 left-[18%] right-0 bottom-0 overflow-hidden rounded-tr-[20px] bg-[#8A8A8A]"
            style={{ clipPath: 'polygon(22% 0,100% 0,100% 100%,0 100%)' }}
          >
            {pic ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={pic} alt="" loading="lazy" className="h-full w-full object-cover" />
            ) : (
              option.memberEmoji && (
                <span className="flex h-full w-full items-center justify-center pl-[15%] text-5xl">{option.memberEmoji}</span>
              )
            )}
          </span>
          {badges && <span className="absolute left-2.5 top-2.5 flex flex-col items-start gap-1">{badges}</span>}
        </div>
        <div className="relative -mt-5 flex flex-1 flex-col gap-2 px-3 pb-3">
          <span className="-ml-5 flex">
            <TitleLabel size={big ? 'lg' : 'sm'}>{option.label}</TitleLabel>
          </span>
          {option.description && <p className="line-clamp-2 text-xs font-semibold text-white/85">{option.description}</p>}
          {children}
        </div>
      </div>
    </div>
  );
}
