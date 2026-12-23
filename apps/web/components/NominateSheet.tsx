'use client';

import { useState } from 'react';
import { MEDIA_KIND_INFO, type Category, type MediaItem, type OptionItem } from '@fw/shared';
import { api } from '@/lib/client';
import { OptionVisual } from './Avatar';
import { ImageUpload } from './ImageUpload';
import { MediaCredit, MediaSearch, MediaSuggestions } from './MediaSearch';
import { Button, Field, Input, Notice } from './ui';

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
  const [imageUrl, setImageUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const mine = options.filter((o) => myNominations.includes(o.id));
  // Tras elegir algo de la búsqueda: se limpia el buscador y se esconden las ideas
  const [searchKey, setSearchKey] = useState(0);
  const [picked, setPicked] = useState(false);

  async function nominate() {
    setBusy(true);
    setMessage(null);
    try {
      const r = await api<{ existed: boolean }>(`/api/categories/${category.id}/nominations`, { body: { label, imageUrl } });
      setLabel('');
      setImageUrl('');
      onChange();
      if (r.existed) setMessage({ text: `“${label.trim()}” ya estaba nominado: se sumó tu nominación.`, ok: true });
      else onClose();
    } catch (e) {
      setMessage({ text: (e as Error).message, ok: false });
    } finally {
      setBusy(false);
    }
  }

  async function nominateMedia(media: MediaItem) {
    setBusy(true);
    setMessage(null);
    try {
      await api(`/api/categories/${category.id}/nominations`, { body: { media } });
      onChange();
      setPicked(true);
      setSearchKey((k) => k + 1);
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
      if (mine.length <= 1) setPicked(false);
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
        <h2 className="mb-4 text-2xl font-black">Nominar</h2>
        {category.mediaKind ? (
          <div className={busy ? 'pointer-events-none space-y-3 opacity-60' : 'space-y-3'}>
            <MediaSearch
              key={searchKey}
              kind={category.mediaKind}
              onPick={nominateMedia}
              placeholder={MEDIA_KIND_INFO[category.mediaKind].placeholder}
              empty={
                picked ? null : (
                <MediaSuggestions
                  kind={category.mediaKind}
                  onPick={nominateMedia}
                  excludeIds={options.flatMap((o) => (o.media ? [o.media.id] : []))}
                />
                )
              }
            />
            {!picked && <p className="text-xs text-white/45">Toca una para nominarla. Puedes nominar varias; si alguien ya nominó la misma, se suma tu nominación.</p>}
            <MediaCredit kind={category.mediaKind} source={options.find((o) => o.media)?.media?.source} />
          </div>
        ) : (
        <div className="space-y-4">
          <Field label="Nombre">
            <Input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={80} placeholder="Ej: El asado de Año Nuevo" autoFocus />
          </Field>
          <div className="space-y-1.5">
            <span className="text-sm font-semibold text-white/80">Foto</span>
            <ImageUpload value={imageUrl || null} onChange={(url) => setImageUrl(url ?? '')} size={96} />
          </div>
          <Button className="w-full" size="lg" disabled={busy || !label.trim() || !imageUrl} onClick={nominate}>
            {busy ? 'Enviando…' : 'Nominar'}
          </Button>
          <p className="text-xs text-white/45">Puedes nominar todas las cosas que quieras. Si alguien ya nominó lo mismo, se suma tu nominación.</p>
        </div>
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
