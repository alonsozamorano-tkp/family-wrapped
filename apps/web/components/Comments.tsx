'use client';

import { useState } from 'react';
import type { CommentItem, OptionItem } from '@fw/shared';
import { api, useApi } from '@/lib/client';
import { timeAgo } from '@/lib/format';
import { Avatar } from './Avatar';
import { Button, Notice, Select, Textarea } from './ui';

export function Comments({ categoryId, meId, options }: { categoryId: number; meId: number; options: OptionItem[] }) {
  const { data, reload } = useApi<CommentItem[]>(`/api/categories/${categoryId}/comments`, { refresh: 10000 });
  const [body, setBody] = useState('');
  const [optionId, setOptionId] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const labels = new Map(options.map((o) => [o.id, o.label]));

  async function send() {
    setBusy(true);
    try {
      await api(`/api/categories/${categoryId}/comments`, {
        body: { body, optionId: optionId ? Number(optionId) : null },
      });
      setBody('');
      setError(null);
      await reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    if (!confirm('¿Borrar tu comentario?')) return;
    await api(`/api/comments/${id}`, { method: 'DELETE' }).catch(() => {});
    await reload();
  }

  return (
    <section className="mt-10">
      <h3 className="mb-3 text-lg font-extrabold">💬 Comentarios</h3>
      <div className="space-y-2 rounded-2xl bg-white/[0.06] p-3">
        <Textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={500} placeholder="Opina, molesta, defiende a tu candidato…" />
        <div className="flex gap-2">
          {options.length > 0 && (
            <Select value={optionId} onChange={(e) => setOptionId(e.target.value)} className="flex-1 py-2 text-sm">
              <option value="">Sobre la categoría</option>
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  Sobre: {o.label}
                </option>
              ))}
            </Select>
          )}
          <Button onClick={send} disabled={busy || !body.trim()}>
            Enviar
          </Button>
        </div>
        {error && <Notice tone="red">{error}</Notice>}
      </div>

      <ul className="mt-4 space-y-3">
        {(data ?? []).map((c) => (
          <li key={c.id} className="flex gap-3">
            <Avatar emoji={c.memberEmoji} color={c.memberColor} photo={c.memberPhoto} name={c.memberName} size={34} />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-white/50">
                <span className="font-bold text-white/80">{c.memberName}</span> · {timeAgo(c.createdAt)}
                {c.optionId && labels.has(c.optionId) && <> · sobre {labels.get(c.optionId)}</>}
              </p>
              <p className="whitespace-pre-wrap break-words text-sm">{c.body}</p>
              {c.memberId === meId && (
                <button onClick={() => remove(c.id)} className="text-xs text-white/40 hover:text-red-300">
                  Borrar
                </button>
              )}
            </div>
          </li>
        ))}
        {data && data.length === 0 && <p className="text-sm text-white/40">Sin comentarios todavía.</p>}
      </ul>
    </section>
  );
}
