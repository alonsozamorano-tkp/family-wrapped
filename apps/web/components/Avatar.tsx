import type { OptionItem } from '@fw/shared';
import { cn } from './ui';

export function Avatar({
  emoji,
  color,
  name,
  photo,
  size = 40,
  className,
}: {
  emoji?: string | null;
  color?: string | null;
  name?: string;
  /** Foto de perfil: si existe, reemplaza al emoji. */
  photo?: string | null;
  size?: number;
  className?: string;
}) {
  if (photo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={photo}
        alt={name ?? ''}
        title={name}
        className={cn('shrink-0 rounded-full object-cover', className)}
        style={{ width: size, height: size, background: color ?? '#2a2a2a' }}
      />
    );
  }
  return (
    <span
      title={name}
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full leading-none', className)}
      style={{ width: size, height: size, background: color ?? '#2a2a2a', fontSize: size * 0.55 }}
    >
      {emoji || name?.[0]?.toUpperCase() || '?'}
    </span>
  );
}

const GRADIENTS = [
  'from-pink-500 to-orange-400',
  'from-emerald-500 to-lime-400',
  'from-sky-500 to-indigo-500',
  'from-fuchsia-500 to-purple-600',
  'from-amber-400 to-rose-500',
  'from-teal-400 to-cyan-600',
];

/** Imagen de una opción: foto si tiene, avatar si es un integrante, o un degradado con su inicial. */
export function OptionVisual({
  option,
  size = 56,
  className,
}: {
  option: Pick<OptionItem, 'id' | 'label' | 'imageUrl' | 'memberId' | 'memberEmoji' | 'memberColor' | 'memberPhoto'>;
  size?: number;
  className?: string;
}) {
  if (option.imageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={option.imageUrl}
        alt={option.label}
        className={cn('shrink-0 rounded-xl object-cover', className)}
        style={{ width: size, height: size }}
      />
    );
  }
  if (option.memberId) {
    return (
      <Avatar emoji={option.memberEmoji} color={option.memberColor} photo={option.memberPhoto} name={option.label} size={size} className={className} />
    );
  }
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br font-black text-white/90',
        GRADIENTS[option.id % GRADIENTS.length],
        className,
      )}
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {option.label[0]?.toUpperCase()}
    </span>
  );
}
