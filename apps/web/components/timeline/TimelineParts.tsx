'use client';

import { useState, type ReactNode } from 'react';
import type { TimelineCommentItem, TimelineEvent, TimelineIdea } from '@fw/shared';
import { api } from '@/lib/client';
import { Avatar } from '../Avatar';
import { ImageUpload } from '../ImageUpload';
import { Button, cn, Field, Input, Notice, Select } from '../ui';

export const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

/** Año fijo de la línea del tiempo. */
export const TIMELINE_YEAR = 2026;
const daysIn = (month: number) => new Date(Date.UTC(TIMELINE_YEAR, month, 0)).getUTCDate();

/** Fecha del 2026: solo día y mes (el año queda fijo). */
function DayMonthInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(value);
  const month = m ? Number(m[1]) : 0;
  const day = m ? Number(m[2]) : 0;
  const emit = (d: number, mo: number) => {
    if (!d || !mo) return onChange(d || mo ? `${TIMELINE_YEAR}-${String(mo || 0).padStart(2, '0')}-${String(d || 0).padStart(2, '0')}` : '');
    const dd = Math.min(d, daysIn(mo));
    onChange(`${TIMELINE_YEAR}-${String(mo).padStart(2, '0')}-${String(dd).padStart(2, '0')}`);
  };
  return (
    <div className="flex items-center gap-2">
      <Select value={day || ''} onChange={(e) => emit(Number(e.target.value), month)} className="w-20" aria-label="Día">
        <option value="">Día</option>
        {Array.from({ length: month ? daysIn(month) : 31 }, (_, i) => (
          <option key={i + 1} value={i + 1}>
            {i + 1}
          </option>
        ))}
      </Select>
      <Select value={month || ''} onChange={(e) => emit(day, Number(e.target.value))} className="w-36" aria-label="Mes">
        <option value="">Mes</option>
        {MONTHS.map((name, i) => (
          <option key={name} value={i + 1}>
            {name}
          </option>
        ))}
      </Select>
      <span className="rounded-[12px] bg-white/5 px-3 py-2.5 font-extrabold text-white/70">{TIMELINE_YEAR}</span>
    </div>
  );
}

const validDate = (v: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  return !!m && Number(m[1]) === TIMELINE_YEAR && Number(m[2]) >= 1 && Number(m[3]) >= 1;
};

export function formatDay(date: string) {
  const [y, m, d] = date.split('-').map(Number);
  return `${d} de ${MONTHS[(m ?? 1) - 1]!.toLowerCase()}${y && y !== 2026 ? ` ${y}` : ''}`;
}

export function Heart({ filled, className = 'h-5 w-5' }: { filled: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        d="M12 21s-7.5-4.6-9.6-9.2C.9 8.5 3 4.5 6.9 4.5c2.1 0 3.6 1.2 5.1 3 1.5-1.8 3-3 5.1-3 3.9 0 6 4 4.5 7.3C19.5 16.4 12 21 12 21Z"
        fill={filled ? '#F037A5' : 'none'}
        stroke={filled ? '#F037A5' : 'currentColor'}
        strokeWidth="1.8"
      />
    </svg>
  );
}

/** Tarjeta del listado: like y comentar ahí mismo; tocar la foto abre el detalle. */
export function TimelineCard({
  e,
  onLike,
  onComment,
  onOpen,
}: {
  e: TimelineEvent;
  onLike: () => void;
  onComment: () => void;
  onOpen: () => void;
}) {
  return (
    <article className="flex items-center gap-3 rounded-[18px] bg-[#121212] p-2 pr-2.5">
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={e.photoUrl} alt="" loading="lazy" className="h-[72px] w-[72px] shrink-0 rounded-[14px] object-cover" />
        <span className="min-w-0 flex-1 space-y-1">
          <span className="inline-flex rounded-md bg-[#1ED760] px-1.5 py-px text-[10px] font-extrabold text-black">{formatDay(e.date)}</span>
          <span className="line-clamp-2 block font-black leading-tight">{e.title}</span>
          {e.author && (
            <span className="flex items-center gap-1 truncate text-[11px] text-white/50">
              <Avatar emoji={e.author.emoji} color={e.author.color} photo={e.author.photoUrl} size={14} /> {e.author.name}
            </span>
          )}
        </span>
      </button>
      <div className="flex shrink-0 flex-col gap-1.5">
        <button
          type="button"
          onClick={onLike}
          className={cn(
            'flex min-w-14 items-center justify-center gap-1 rounded-[10px] px-2 py-1.5 text-xs font-extrabold transition active:scale-90',
            e.likedByMe ? 'bg-[#F037A5]/15 text-[#F037A5]' : 'bg-white/5 text-white/80',
          )}
          aria-label={e.likedByMe ? 'Quitar like' : 'Me gusta'}
        >
          <Heart filled={e.likedByMe} /> {e.likes}
        </button>
        <button
          type="button"
          onClick={onComment}
          aria-label="Comentar"
          className="flex min-w-14 items-center justify-center gap-1 rounded-[10px] bg-white/5 px-2 py-1.5 text-xs font-extrabold text-white/80 active:scale-90"
        >
          <span aria-hidden>💬</span> {e.comments}
        </button>
      </div>
    </article>
  );
}

/** Formulario para crear o editar un evento (nombre, fecha y foto). */
export function EventForm({
  initial,
  onSave,
  onCancel,
  onDelete,
  titlePlaceholder,
}: {
  initial?: { title: string; date: string; photoUrl: string };
  titlePlaceholder?: string;
  onSave: (v: { title: string; date: string; photoUrl: string }) => Promise<void>;
  onCancel: () => void;
  onDelete?: () => Promise<void>;
}) {
  const [title, setTitle] = useState(initial?.title ?? '');
  // Si un evento antiguo quedó con otro año, lo pasamos al 2026 (mismo día y mes).
  const [date, setDate] = useState(initial?.date ? `${TIMELINE_YEAR}${initial.date.slice(4)}` : '');
  const [photoUrl, setPhotoUrl] = useState(initial?.photoUrl ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function save() {
    setBusy(true);
    setError(null);
    try {
      await onSave({ title: title.trim(), date, photoUrl });
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      <Field label="¿Qué pasó?">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder={titlePlaceholder ? `Ej: ${titlePlaceholder}` : "Ej: Nació la Antonia"} autoFocus />
      </Field>
      <div className="space-y-1.5">
        <span className="text-sm font-semibold text-white/80">¿Cuándo fue?</span>
        <DayMonthInput value={date} onChange={setDate} />
        <p className="text-xs text-white/50">¿No te acuerdas del día exacto? Pon uno aproximado, no pasa nada.</p>
      </div>
      <div className="space-y-1.5">
        <span className="text-sm font-semibold text-white/80">Foto</span>
        <ImageUpload value={photoUrl || null} onChange={(u) => setPhotoUrl(u ?? '')} size={120} aspect={4 / 3} />
      </div>
      {error && <Notice tone="red">{error}</Notice>}
      <Button size="lg" className="w-full" disabled={busy || !title.trim() || !validDate(date) || !photoUrl} onClick={save}>
        {busy ? 'Guardando…' : initial ? 'Guardar cambios' : 'Agregar a la línea'}
      </Button>
      {onDelete && (
        <Button
          variant="danger"
          className="w-full"
          disabled={busy}
          onClick={async () => {
            if (confirm('¿Borrar este evento (con sus likes y comentarios)?')) await onDelete();
          }}
        >
          Borrar evento
        </Button>
      )}
      <Button variant="secondary" className="w-full" onClick={onCancel}>
        Cancelar
      </Button>
    </div>
  );
}

/** Lista de comentarios + caja para escribir. */
export function CommentsBox({
  eventId,
  initial,
  autoFocus,
  onCount,
}: {
  eventId: number;
  initial: TimelineCommentItem[];
  autoFocus?: boolean;
  onCount: (n: number) => void;
}) {
  const [list, setList] = useState(initial);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function send() {
    if (!text.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ comments: TimelineCommentItem[] }>(`/api/timeline/${eventId}/comments`, { body: { text } });
      setList(r.comments);
      onCount(r.comments.length);
      setText('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function remove(id: number) {
    const r = await api<{ comments: TimelineCommentItem[] }>(`/api/timeline/${eventId}/comments?commentId=${id}`, { method: 'DELETE' });
    setList(r.comments);
    onCount(r.comments.length);
  }
  return (
    <div className="space-y-3">
      {list.length === 0 && <p className="text-sm text-white/45">Nadie ha comentado todavía.</p>}
      <ul className="space-y-2">
        {list.map((c) => (
          <li key={c.id} className="flex items-start gap-2.5 rounded-[14px] bg-white/[0.05] p-2.5">
            {c.author && <Avatar emoji={c.author.emoji} color={c.author.color} photo={c.author.photoUrl} size={30} />}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-white/60">{c.author?.name ?? 'Alguien'}</p>
              <p className="text-sm">{c.text}</p>
            </div>
            {c.mine && (
              <button type="button" onClick={() => remove(c.id)} className="text-xs text-white/40 underline">
                Borrar
              </button>
            )}
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <Input
          value={text}
          autoFocus={autoFocus}
          maxLength={280}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void send();
          }}
          placeholder="Escribe un comentario…"
        />
        <Button disabled={busy || !text.trim()} onClick={send}>
          Enviar
        </Button>
      </div>
      {error && <Notice tone="red">{error}</Notice>}
    </div>
  );
}

/** Hoja que sube desde abajo. */
export function Sheet({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/75 backdrop-blur-sm" onClick={onClose}>
      <div
        className="anim-rise max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] border-t-2 border-[#1ED760]/50 bg-[#121212] p-5 pb-10"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

/** Tarjeta de arriba: una idea de momento que te falta (el 18, tu cumpleaños…). */
export function IdeaCard({ ideas, onUse }: { ideas: TimelineIdea[]; onUse: (idea: TimelineIdea) => void }) {
  // Cada vez que entras parte en una idea al azar
  const [i, setI] = useState(() => Math.floor(Math.random() * 1000));
  const [hidden, setHidden] = useState(false);
  if (!ideas.length || hidden) return null;
  const idea = ideas[i % ideas.length]!;
  return (
    <section className="fw-g7 fw-bgmove fw-speed-3 relative mb-6 overflow-hidden rounded-[22px] p-[1.5px]">
      <div className="flex items-center gap-3 rounded-[21px] bg-black/55 p-4 backdrop-blur">
        <span key={idea.key} className="anim-pop text-4xl">{idea.emoji}</span>
        <div key={`t-${idea.key}`} className="anim-rise min-w-0 flex-1">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-white/70">Te falta contar</p>
          <p className="text-lg font-black leading-tight">{idea.prompt}</p>
          <div className="mt-2.5 flex items-center gap-3">
            <Button size="sm" onClick={() => onUse(idea)}>
              ¡Muéstranos qué hiciste! 📸
            </Button>
            {ideas.length > 1 && (
              <button type="button" className="text-xs font-bold text-white/70 underline" onClick={() => setI((x) => x + 1)}>
                Otra idea ({(i % ideas.length) + 1}/{ideas.length})
              </button>
            )}
          </div>
        </div>
        <button type="button" aria-label="Ocultar" className="self-start px-1 text-xl text-white/50" onClick={() => setHidden(true)}>
          ×
        </button>
      </div>
    </section>
  );
}
