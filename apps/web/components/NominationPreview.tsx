'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { OptionItem, OptionReactionKind, OptionReactions } from '@fw/shared';
import { api } from '@/lib/client';
import { OptionVisual } from './Avatar';
import { cn } from './ui';

export const SUPER_ICON = '🌟';
export const POOP_ICON = '💩';
export const SUPER_LIKES = 2;

type Status = 'ok' | 'own' | 'auto';

/** Los candidatos automáticos (integrantes que agregó el sistema) no entran; las propias solo se miran. */
export function reactionStatus(o: Pick<OptionItem, 'id' | 'memberId' | 'createdBy'>, meId: number, myNominations: number[]): Status {
  if (o.memberId !== null && o.createdBy === null) return 'auto';
  if (o.createdBy === meId || myNominations.includes(o.id)) return 'own';
  return 'ok';
}

/** Toque en la tarjeta, pero no en sus botones, estrellas ni campos. */
export function isCardTap(e: MouseEvent) {
  return !(e.target as HTMLElement).closest('button, a, input, select, textarea, label, [role="button"], [data-no-preview]');
}

interface Ctx {
  open: (o: OptionItem, extra?: (o: OptionItem) => ReactNode) => void;
  mineFor: (id: number) => OptionReactionKind | undefined;
}
const PreviewContext = createContext<Ctx>({ open: () => {}, mineFor: () => undefined });
export const useNominationPreview = () => useContext(PreviewContext);

/**
 * Envuelve la lista de nominaciones de un premio: guarda los super likes / cacas
 * y muestra la vista grande cuando se toca una tarjeta.
 */
export function NominationPreviewProvider({
  initial,
  meId,
  myNominations,
  children,
}: {
  initial?: OptionReactions;
  meId: number;
  myNominations: number[];
  children: ReactNode;
}) {
  const [counts, setCounts] = useState(initial?.counts ?? {});
  const [mine, setMine] = useState(initial?.mine ?? {});
  const [superLeft, setSuperLeft] = useState(initial?.superLeft ?? SUPER_LIKES);
  const [viewing, setViewing] = useState<{ option: OptionItem; extra?: (o: OptionItem) => ReactNode } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [burst, setBurst] = useState<{ kind: OptionReactionKind; n: number } | null>(null);

  const open = useCallback((option: OptionItem, extra?: (o: OptionItem) => ReactNode) => {
    setError(null);
    setViewing({ option, extra });
  }, []);
  const mineFor = useCallback((id: number) => mine[id], [mine]);

  async function react(optionId: number, kind: OptionReactionKind) {
    const next = mine[optionId] === kind ? null : kind;
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ kind: OptionReactionKind | null; super: number; poop: number; superLeft: number }>(`/api/options/${optionId}/reaction`, {
        body: { kind: next },
      });
      setCounts((c) => ({ ...c, [optionId]: { super: r.super, poop: r.poop } }));
      setMine((m) => {
        const n = { ...m };
        if (r.kind) n[optionId] = r.kind;
        else delete n[optionId];
        return n;
      });
      setSuperLeft(r.superLeft);
      if (r.kind) setBurst({ kind: r.kind, n: Date.now() });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <PreviewContext.Provider value={{ open, mineFor }}>
      {children}
      {viewing && (
        <PreviewOverlay
          option={viewing.option}
          extra={viewing.extra}
          status={reactionStatus(viewing.option, meId, myNominations)}
          counts={counts[viewing.option.id] ?? { super: 0, poop: 0 }}
          mine={mine[viewing.option.id]}
          superLeft={superLeft}
          busy={busy}
          error={error}
          burst={burst}
          onReact={(k) => react(viewing.option.id, k)}
          onClose={() => setViewing(null)}
        />
      )}
    </PreviewContext.Provider>
  );
}

function PreviewOverlay({
  option,
  extra,
  status,
  counts,
  mine,
  superLeft,
  busy,
  error,
  burst,
  onReact,
  onClose,
}: {
  option: OptionItem;
  extra?: (o: OptionItem) => ReactNode;
  status: Status;
  counts: { super: number; poop: number };
  mine: OptionReactionKind | undefined;
  superLeft: number;
  busy: boolean;
  error: string | null;
  burst: { kind: OptionReactionKind; n: number } | null;
  onReact: (k: OptionReactionKind) => void;
  onClose: () => void;
}) {
  const pic = option.imageUrl ?? option.memberPhoto ?? option.media?.image ?? null;
  // Ojo: onClose cambia en cada render (al reaccionar); se guarda en una ref para que el bloqueo del scroll
  // se ponga una sola vez y se quite bien al cerrar.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev === 'hidden' ? '' : prev;
    };
  }, []);
  // El emoji grande desaparece solo y nunca bloquea los toques
  const [showBurst, setShowBurst] = useState(false);
  useEffect(() => {
    if (!burst) return;
    setShowBurst(true);
    const id = setTimeout(() => setShowBurst(false), 900);
    return () => clearTimeout(id);
  }, [burst]);

  const superDisabled = busy || (mine !== 'super' && superLeft <= 0);

  return createPortal(
    <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-4 overflow-y-auto bg-black/92 p-4 backdrop-blur" onClick={onClose}>
      <button
        type="button"
        aria-label="Cerrar"
        className="fixed right-3 top-3 z-[80] flex h-12 w-12 items-center justify-center rounded-full bg-white/20 text-2xl font-black backdrop-blur active:scale-90"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
      >
        ✕
      </button>
      <div className="anim-pop relative flex max-h-[58dvh] w-full max-w-lg items-center justify-center" onClick={(e) => e.stopPropagation()}>
        {pic ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={pic} alt={option.label} className="max-h-[58dvh] max-w-full rounded-[18px] object-contain shadow-2xl" />
        ) : (
          <OptionVisual option={option} size={220} />
        )}
        {burst && showBurst && (
          <span key={burst.n} className="fw-heart-pop pointer-events-none absolute text-[7rem] drop-shadow-2xl">
            {burst.kind === 'super' ? SUPER_ICON : POOP_ICON}
          </span>
        )}
      </div>
      <div className="w-full max-w-lg space-y-3 text-center" onClick={(e) => e.stopPropagation()}>
        <p className="text-3xl font-black leading-tight">{option.label}</p>
        {option.description && <p className="text-sm text-white/60">{option.description}</p>}
        {option.reasons[0] && <p className="text-sm italic text-white/50">“{option.reasons[0]}”</p>}
        {extra && <div className="flex justify-center">{extra(option)}</div>}

        {status !== 'auto' && (
          <>
            <div className="flex gap-3 pt-1">
              <ReactButton
                icon={SUPER_ICON}
                label="Super like"
                count={counts.super}
                active={mine === 'super'}
                disabled={status === 'own' || superDisabled}
                activeClass="bg-[#2D46B9] ring-2 ring-[#9CF0E1]"
                onClick={() => onReact('super')}
              />
              <ReactButton
                icon={POOP_ICON}
                label="Caca"
                count={counts.poop}
                active={mine === 'poop'}
                disabled={status === 'own' || busy}
                activeClass="bg-[#7A4A1E] ring-2 ring-[#F59B23]"
                onClick={() => onReact('poop')}
              />
            </div>
            <p className="text-xs text-white/50">
              {status === 'own'
                ? 'Es tu nominación: aquí solo puedes ver cómo le va.'
                : mine === 'super'
                  ? 'Le diste uno de tus super likes. Tócalo de nuevo para quitarlo.'
                  : superLeft > 0
                    ? `Te ${superLeft === 1 ? 'queda 1 super like' : `quedan ${superLeft} super likes`} (de ${SUPER_LIKES}) · cacas ilimitadas`
                    : `Ya usaste tus ${SUPER_LIKES} super likes: quita uno para dárselo a esta · cacas ilimitadas`}
            </p>
          </>
        )}
        {error && <p className="text-sm font-bold text-red-400">{error}</p>}
        <button type="button" onClick={onClose} className="mx-auto mt-1 block rounded-full bg-white/10 px-6 py-2 text-sm font-bold active:scale-95">
          Cerrar
        </button>
      </div>
    </div>,
    document.body,
  );
}

function ReactButton({
  icon,
  label,
  count,
  active,
  disabled,
  activeClass,
  onClick,
}: {
  icon: string;
  label: string;
  count: number;
  active: boolean;
  disabled: boolean;
  activeClass: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'flex flex-1 items-center justify-center gap-2 rounded-[18px] px-4 py-3.5 text-lg font-black transition active:scale-95 disabled:opacity-40',
        active ? activeClass : 'bg-white/10',
      )}
    >
      <span className={cn('text-3xl leading-none', active && 'fw-heart-pop')}>{icon}</span>
      <span>{label}</span>
      <span className="rounded-full bg-black/30 px-2 py-0.5 text-sm">{count}</span>
    </button>
  );
}

/** Marquita en la tarjeta si le diste super like o caca. */
export function MyReactionBadge({ optionId }: { optionId: number }) {
  const kind = useNominationPreview().mineFor(optionId);
  if (!kind) return null;
  return (
    <span className="rounded-md bg-black/70 px-1.5 py-0.5 text-sm leading-none" title={kind === 'super' ? 'Le diste super like' : 'Le diste caca'}>
      {kind === 'super' ? SUPER_ICON : POOP_ICON}
    </span>
  );
}
