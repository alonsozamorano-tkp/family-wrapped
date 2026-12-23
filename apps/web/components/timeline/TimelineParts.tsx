'use client';

import { useState, type ReactNode } from 'react';
import type { TimelineCommentItem, TimelineEvent } from '@fw/shared';
import { api } from '@/lib/client';
import { Avatar } from '../Avatar';
import { ImageUpload } from '../ImageUpload';
import { Button, cn, Field, Input, Notice } from '../ui';

export const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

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
    <article className="overflow-hidden rounded-[22px] bg-[#121212]">
      <button type="button" onClick={onOpen} className="block w-full text-left">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={e.photoUrl} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
        <div className="space-y-1 px-4 pt-3">
          <span className="inline-flex rounded-lg bg-[#1ED760] px-2 py-0.5 text-[11px] font-extrabold text-black">{formatDay(e.date)}</span>
          <p className="text-lg font-black leading-tight">{e.title}</p>
          {e.author && (
            <p className="flex items-center gap-1.5 text-xs text-white/55">
              <Avatar emoji={e.author.emoji} color={e.author.color} photo={e.author.photoUrl} size={18} /> {e.author.name}
            </p>
          )}
        </div>
      </button>
      <div className="flex items-center gap-2 px-3 py-3">
        <button
          type="button"
          onClick={onLike}
          className={cn(
            'flex items-center gap-1.5 rounded-[12px] px-3 py-2 text-sm font-extrabold transition active:scale-90',
            e.likedByMe ? 'bg-[#F037A5]/15 text-[#F037A5]' : 'bg-white/5 text-white/80',
          )}
          aria-label={e.likedByMe ? 'Quitar like' : 'Me gusta'}
        >
          <Heart filled={e.likedByMe} /> {e.likes}
        </button>
        <button type="button" onClick={onComment} className="flex items-center gap-1.5 rounded-[12px] bg-white/5 px-3 py-2 text-sm font-extrabold text-white/80 active:scale-90">
          <span aria-hidden>💬</span> {e.comments}
        </button>
        <span className="flex-1" />
        <button type="button" onClick={onOpen} className="text-xs font-bold text-white/45">
          Ver más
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
}: {
  initial?: { title: string; date: string; photoUrl: string };
  onSave: (v: { title: string; date: string; photoUrl: string }) => Promise<void>;
  onCancel: () => void;
  onDelete?: () => Promise<void>;
}) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [date, setDate] = useState(initial?.date ?? '');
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
        <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="Ej: Nació la Antonia" autoFocus />
      </Field>
      <Field label="Fecha">
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="max-w-52" />
      </Field>
      <div className="space-y-1.5">
        <span className="text-sm font-semibold text-white/80">Foto</span>
        <ImageUpload value={photoUrl || null} onChange={(u) => setPhotoUrl(u ?? '')} size={120} />
      </div>
      {error && <Notice tone="red">{error}</Notice>}
      <Button size="lg" className="w-full" disabled={busy || !title.trim() || !date || !photoUrl} onClick={save}>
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
