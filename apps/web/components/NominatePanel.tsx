'use client';

import { useState } from 'react';
import type { Category, MemberPublic, OptionItem } from '@fw/shared';
import { api, useApi } from '@/lib/client';
import { Avatar, OptionVisual } from './Avatar';
import { ImageUpload } from './ImageUpload';
import { Badge, Button, cn, Field, Input, Notice, Textarea } from './ui';

export function NominatePanel({
  category,
  options,
  myNominations,
  onChange,
}: {
  category: Category;
  options: OptionItem[];
  myNominations: number[];
  onChange: () => void;
}) {
  const isMember = category.optionKind === 'member';
  const { data: people } = useApi<MemberPublic[]>(isMember ? '/api/members' : null);
  const [target, setTarget] = useState<number | null>(null);
  const [label, setLabel] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const left = category.maxNominations - myNominations.length;
  const sorted = [...options].sort((a, b) => b.nominationCount - a.nominationCount || a.label.localeCompare(b.label));

  async function nominate(payload: Record<string, unknown>) {
    setBusy(true);
    setMessage(null);
    try {
      await api(`/api/categories/${category.id}/nominations`, { body: payload });
      setMessage({ text: '¡Nominación enviada! 🎉', ok: true });
      setTarget(null);
      setLabel('');
      setDescription('');
      setImageUrl('');
      setReason('');
      onChange();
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

  function submit() {
    if (isMember) void nominate({ targetMemberId: target, reason });
    else void nominate({ label, description, imageUrl, reason });
  }

  return (
    <div className="space-y-6">
      {category.membersCanNominate ? (
        <div className="space-y-4 rounded-2xl bg-white/[0.06] p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold">Tu nominación</h3>
            <Badge tone={left > 0 ? 'green' : 'amber'}>
              Te quedan {left} de {category.maxNominations}
            </Badge>
          </div>

          {left > 0 ? (
            <>
              {isMember ? (
                <div className="grid grid-cols-4 gap-2">
                  {(people ?? []).map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setTarget(p.id)}
                      className={cn(
                        'flex flex-col items-center gap-1 rounded-xl p-2 text-[11px] font-semibold transition',
                        target === p.id ? 'bg-[#1db954] text-black' : 'bg-white/5',
                      )}
                    >
                      <Avatar emoji={p.emoji} color={p.color} photo={p.photoUrl} size={40} />
                      <span className="line-clamp-1">{p.name}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <>
                  <Field label="¿Qué nominas?">
                    <Input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={80} placeholder="Ej: El asado de Año Nuevo" />
                  </Field>
                  <Field label="Detalle (opcional)">
                    <Input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} />
                  </Field>
                  <div className="space-y-1.5">
                    <span className="text-sm font-semibold text-white/80">Foto (opcional)</span>
                    <ImageUpload value={imageUrl || null} onChange={(url) => setImageUrl(url ?? '')} size={80} />
                  </div>
                </>
              )}
              <Field label="¿Por qué? (opcional, se muestra sin tu nombre)">
                <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={280} placeholder="Cuéntanos…" />
              </Field>
              <Button className="w-full" disabled={busy || (isMember ? !target : !label.trim())} onClick={submit}>
                {busy ? 'Enviando…' : 'Nominar'}
              </Button>
            </>
          ) : (
            <p className="text-sm text-white/60">Ya usaste todas tus nominaciones. Puedes quitar una para cambiarla.</p>
          )}
          {message && <Notice tone={message.ok ? 'green' : 'red'}>{message.text}</Notice>}
        </div>
      ) : (
        <Notice>En esta categoría las opciones las define el admin.</Notice>
      )}

      <div>
        <h3 className="mb-3 font-extrabold">Nominados hasta ahora ({options.length})</h3>
        {sorted.length === 0 && <p className="text-sm text-white/50">Nadie ha nominado todavía. ¡Sé el primero!</p>}
        <ul className="space-y-2">
          {sorted.map((o) => {
            const mine = myNominations.includes(o.id);
            return (
              <li key={o.id} className="rounded-2xl bg-white/[0.06] p-3">
                <div className="flex items-center gap-3">
                  <OptionVisual option={o} size={48} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{o.label}</p>
                    <p className="text-xs text-white/50">
                      🔥 {o.nominationCount} {o.nominationCount === 1 ? 'nominación' : 'nominaciones'}
                      {o.description ? ` · ${o.description}` : ''}
                    </p>
                  </div>
                  {category.membersCanNominate &&
                    (mine ? (
                      <Button size="sm" variant="ghost" disabled={busy} onClick={() => remove(o.id)}>
                        Quitar
                      </Button>
                    ) : (
                      left > 0 && (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={busy}
                          onClick={() => nominate(o.memberId ? { targetMemberId: o.memberId } : { label: o.label })}
                        >
                          Yo también
                        </Button>
                      )
                    ))}
                </div>
                {o.reasons.length > 0 && (
                  <ul className="mt-2 space-y-1 border-l-2 border-white/10 pl-3">
                    {o.reasons.slice(0, 3).map((r, i) => (
                      <li key={i} className="text-xs italic text-white/60">
                        “{r}”
                      </li>
                    ))}
                    {o.reasons.length > 3 && <li className="text-xs text-white/40">y {o.reasons.length - 3} más…</li>}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
