import Link from 'next/link';
import { TitleLabel } from '@/components/CategoryCard';
import { Badge, cn } from '@/components/ui';

/** Tarjeta grande de sección (fondo de color con movimiento + título en etiqueta). */
export function SectionCard({
  href,
  title,
  subtitle,
  progress,
  gradient,
}: {
  href: string;
  title: string;
  subtitle: string;
  progress: { done: number; total: number } | null;
  gradient: string;
}) {
  const complete = progress && progress.total > 0 && progress.done >= progress.total;
  return (
    <Link href={href} className={cn('fw-bgmove relative flex min-h-28 items-end rounded-[20px] p-4 pl-0 transition active:scale-[0.98]', gradient)}>
      <span className="-ml-2.5 min-w-0 flex-1">
        <TitleLabel size="lg">{title}</TitleLabel>
        <span className="mt-2 block pl-2.5 text-sm font-semibold text-white/85">{subtitle}</span>
      </span>
      {progress && progress.total > 0 && (
        <span className="absolute right-3 top-3">
          <Badge tone={complete ? 'green' : 'amber'}>{complete ? 'Listo' : `${progress.done}/${progress.total}`}</Badge>
        </span>
      )}
    </Link>
  );
}

