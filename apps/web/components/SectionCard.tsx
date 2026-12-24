import Link from 'next/link';
import { TitleLabel } from '@/components/CategoryCard';
import { Badge, cn } from '@/components/ui';

/**
 * Tarjeta grande de sección (fondo de color con movimiento + título en etiqueta).
 * Con `cover`, lleva la foto a la derecha cortada en diagonal y asomando por arriba (como las de categoría).
 */
export function SectionCard({
  href,
  title,
  subtitle,
  progress,
  gradient,
  cover,
}: {
  href: string;
  title: string;
  subtitle: string;
  progress: { done: number; total: number } | null;
  gradient: string;
  /** undefined = sin espacio de foto; null = espacio gris (todavía no hay foto) */
  cover?: string | null;
}) {
  const complete = progress && progress.total > 0 && progress.done >= progress.total;
  const withCover = cover !== undefined;
  return (
    <Link
      href={href}
      className={cn(
        'fw-bgmove relative flex items-end rounded-[20px] p-4 pl-0 transition active:scale-[0.98]',
        withCover ? 'mt-5 min-h-40' : 'min-h-28',
        gradient,
      )}
    >
      {withCover && (
        <span
          className="absolute -top-4 bottom-0 right-0 w-[55%] overflow-hidden rounded-r-[20px] bg-[#8A8A8A]"
          style={{ clipPath: 'polygon(28% 0,100% 0,100% 100%,0 100%)' }}
        >
          {cover && (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={cover} src={cover} alt="" className="fw-fade-in h-full w-full object-cover" />
          )}
        </span>
      )}
      <span className={cn('relative -ml-2.5 min-w-0', withCover ? 'max-w-[62%]' : 'flex-1')}>
        <TitleLabel size="lg">{title}</TitleLabel>
        <span className="mt-2 block pl-5 text-sm font-semibold text-white/90 [text-shadow:0_1px_6px_rgba(0,0,0,0.5)]">{subtitle}</span>
      </span>
      {progress && progress.total > 0 && (
        <span className={cn('absolute top-3', withCover ? 'left-3' : 'right-3')}>
          <Badge tone={complete ? 'green' : 'amber'}>{complete ? 'Listo' : `${progress.done}/${progress.total}`}</Badge>
        </span>
      )}
    </Link>
  );
}
