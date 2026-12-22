'use client';

import { useState } from 'react';
import type { Category, OptionItem } from '@fw/shared';
import { api } from '@/lib/client';
import { OptionVisual } from './Avatar';
import { ImageUpload } from './ImageUpload';
import { Badge, Button, Field, Input, Notice, Textarea } from './ui';

/** Botón "+" flotante (abajo a la derecha) que abre el formulario para nominar. */
export function NominateFab({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Nominar"
      className="fw-b-selected fixed bottom-6 z-30 flex h-16 w-16 items-center justify-center rounded-[18px] text-4xl font-black leading-none shadow-[0_8px_30px_rgba(0,0,0,0.6)] transition active:scale-90"
      style={{ right: 'max(1rem, calc(50vw - 14rem + 1rem))' }}
    >
      +
    </button>
  );
}

/** Hoja que sube desde abajo: nominar algo nuevo y ver/quitar mis nominaciones. */
export function NominateSheet({
  category,
  options,
  myNominations,
  onClose,
  onChange,
}: {
  category: Category;
  options: OptionItem[];
  myNominations: number[];
  onClose: () => void;
  onChange: () => void;
}) {
  const [label, setLabel] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const left = category.maxNominations - myNominations.length;
  const mine = options.filter((o) => myNominations.includes(o.id));

  async function nominate() {
    setBusy(true);
    setMessage(null);
    try {
      await api(`/api/categories/${category.id}/nominations`, { body: { label, description, imageUrl, reason } });
      setLabel('');
      setDescription('');
      setImageUrl('');
      setReason('');
      onChange();
      onClose();
    } catch (e) {
      setMessage({ text: (e as Error).message, ok: false });
    } finally {
      setBusy(false);
    }
  }

  async function remove(optionId: number) {
    setBusy(true);
    try {
      await api(`/api/categories/${category.id}/nominations`, { method: 'DELETE', body: { optionId } });
      onChange();
    } catch (e) {
      setMessage({ text: (e as Error).message, ok: false });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div
        className="anim-rise max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] border-t-2 border-[#1ED760]/50 bg-[#121212] p-5 pb-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-2xl font-black">Nominar</h2>
          <Badge tone={left > 0 ? 'green' : 'amber'}>
            Te quedan {left} de {category.maxNominations}
          </Badge>
        </div>

        {left > 0 ? (
          <div className="space-y-4">
            <Field label="¿Qué nominas?">
              <Input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={80} placeholder="Ej: El asado de Año Nuevo" autoFocus />
            </Field>
            <Field label="Detalle (opcional)">
              <Input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} />
            </Field>
            <div className="space-y-1.5">
              <span className="text-sm font-semibold text-white/80">Foto (opcional, sale en la tarjeta)</span>
              <ImageUpload value={imageUrl || null} onChange={(url) => setImageUrl(url ?? '')} size={80} />
            </div>
            <Field label="¿Por qué? (opcional, se muestra sin tu nombre)">
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={280} placeholder="Cuéntanos…" />
            </Field>
            <Button className="w-full" size="lg" disabled={busy || !label.trim()} onClick={nominate}>
              {busy ? 'Enviando…' : 'Nominar'}
            </Button>
          </div>
        ) : (
          <Notice>Ya usaste todas tus nominaciones. Quita una para nominar otra cosa.</Notice>
        )}
        {message && (
          <div className="mt-3">
            <Notice tone={message.ok ? 'green' : 'red'}>{message.text}</Notice>
          </div>
        )}

        {mine.length > 0 && (
          <div className="mt-6 space-y-2">
            <h3 className="font-extrabold">Tus nominaciones</h3>
            {mine.map((o) => (
              <div key={o.id} className="flex items-center gap-3 rounded-[14px] bg-white/5 p-2.5">
                <OptionVisual option={o} size={40} />
                <span className="min-w-0 flex-1 truncate font-bold">{o.label}</span>
                <Button size="sm" variant="ghost" disabled={busy} onClick={() => remove(o.id)}>
                  Quitar
                </Button>
              </div>
            ))}
          </div>
        )}

        <Button variant="secondary" className="mt-6 w-full" onClick={onClose}>
          Cerrar
        </Button>
      </div>
    </div>
  );
}
