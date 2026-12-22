import Link from 'next/link';
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';

export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(' ');
}

const buttonVariants = {
  primary: 'fw-b-primary',
  secondary: 'fw-b-secondary',
  selected: 'fw-b-selected',
  ghost: 'border-2 border-transparent text-white/70 hover:bg-white/5 hover:text-white',
  danger: 'fw-b-danger',
} as const;

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof buttonVariants; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <button
      {...props}
      className={cn(
        'inline-flex select-none items-center justify-center gap-2 font-extrabold transition active:scale-95 disabled:pointer-events-none disabled:opacity-40',
        size === 'sm' && 'rounded-[10px] px-3 py-1.5 text-xs',
        size === 'md' && 'rounded-[14px] px-5 py-3 text-sm',
        size === 'lg' && 'rounded-[14px] px-6 py-4 text-base',
        buttonVariants[variant],
        className,
      )}
    />
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('rounded-3xl bg-[#121212] p-4', className)}>{children}</div>;
}

const fieldBase = 'fw-input w-full rounded-[14px] px-4 py-3 text-white placeholder-white/35';

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(fieldBase, className)} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn(fieldBase, 'min-h-20 resize-y', className)} />;
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn(fieldBase, 'appearance-none', className)} />;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-semibold text-white/80">{label}</span>
      {children}
      {hint && <span className="block text-xs text-white/45">{hint}</span>}
    </label>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-4 rounded-[14px] bg-white/5 px-4 py-3 text-left"
    >
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        {hint && <span className="block text-xs text-white/45">{hint}</span>}
      </span>
      <span className={cn('relative h-6 w-11 shrink-0 rounded-full transition', checked ? 'bg-[#1ED760]' : 'bg-white/20')}>
        <span
          className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all', checked ? 'left-[22px]' : 'left-0.5')}
        />
      </span>
    </button>
  );
}

export function Badge({ children, tone = 'default' }: { children: ReactNode; tone?: 'default' | 'green' | 'amber' | 'red' | 'blue' }) {
  const tones = {
    default: 'border border-[#535353] text-[#B3B3B3]',
    green: 'bg-[#1ED760] text-black',
    amber: 'bg-[#CDF564] text-black',
    red: 'bg-[#F037A5] text-black',
    blue: 'border border-[#1ED760] text-[#1ED760]',
  };
  return <span className={cn('inline-flex items-center gap-1 rounded-lg px-2.5 py-0.5 text-xs font-extrabold', tones[tone])}>{children}</span>;
}

export function Loading({ label = 'Cargando…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-white/50">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/20 border-t-[#1ED760]" />
      {label}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-xl bg-red-500/10 p-4 text-sm text-red-200">
      {message}
      {onRetry && (
        <button onClick={onRetry} className="ml-2 font-bold underline">
          Reintentar
        </button>
      )}
    </div>
  );
}

export function Notice({ children, tone = 'green' }: { children: ReactNode; tone?: 'green' | 'red' }) {
  return (
    <p className={cn('rounded-[14px] px-4 py-3 text-sm', tone === 'green' ? 'bg-[#1ED760]/15 text-[#1ED760]' : 'bg-red-500/10 text-red-200')}>
      {children}
    </p>
  );
}

export function BackLink({ href, label = 'Volver' }: { href: string; label?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-sm font-semibold text-white/60 hover:text-white">
      ← {label}
    </Link>
  );
}

export function SectionTitle({ children, extra }: { children: ReactNode; extra?: ReactNode }) {
  return (
    <div className="mb-3 mt-8 flex items-end justify-between">
      <h2 className="text-lg font-extrabold tracking-tight">{children}</h2>
      {extra}
    </div>
  );
}
