'use client';

import { useState } from 'react';
import type { TimelineCommentItem, TimelineEvent } from '@fw/shared';
import { Avatar } from '@/components/Avatar';
import { EventForm, formatDay } from '@/components/timeline/TimelineParts';
import { Button, Card, ErrorBox, Loading } from '@/components/ui';
import { api, useApi } from '@/lib/client';

type Data = { events: TimelineEvent[]; comments: (TimelineCommentItem & { eventId: number })[] };

/** Admin: editar o borrar cualquier evento de la línea del año y sus comentarios. */
export default function AdminTimeline() {
  const { data, error, reload } = useApi<Data>('/api/admin/timeline', { loginPath: '/admin/login' });
  const [editing, setEditing] = useState<number | null>(null);
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  return (
    <main className="space-y-6">
      <h1 className="text-3xl font-black">Línea del año</h1>
      <p className="text-sm text-white/60">
        Los momentos que sube la familia, ordenados por fecha. Aquí puedes corregir el nombre, la fecha o la foto, o borrar eventos y comentarios.
        En la fiesta se muestra desde Control fiesta (“🗓️ Línea del año”) o sola en el Modo automático.
      </p>
      {data.events.length === 0 && <p className="text-white/50">Todavía no hay eventos.</p>}
      <div className="space-y-3">
        {data.events.map((e) => {
          const comments = data.comments.filter((c) => c.eventId === e.id);
          return (
            <Card key={e.id} className="space-y-3">
              {editing === e.id ? (
                <EventForm
                  initial={{ title: e.title, date: e.date, photoUrl: e.photoUrl }}
                  onCancel={() => setEditing(null)}
                  onSave={async (v) => {
                    await api('/api/admin/timeline', { method: 'PATCH', body: { id: e.id, ...v } });
                    setEditing(null);
                    await reload();
                  }}
                  onDelete={async () => {
                    await api(`/api/admin/timeline?id=${e.id}`, { method: 'DELETE' });
                    setEditing(null);
                    await reload();
                  }}
                />
              ) : (
                <div className="flex gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={e.photoUrl} alt="" className="h-20 w-28 shrink-0 rounded-[12px] object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#1ED760]">{formatDay(e.date)}</p>
                    <p className="font-black">{e.title}</p>
                    <p className="text-xs text-white/50">
                      {e.author?.name ?? 'Sin autor'} · ❤️ {e.likes} · 💬 {e.comments}
                    </p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => setEditing(e.id)}>
                    Editar
                  </Button>
                </div>
              )}
              {comments.length > 0 && (
                <ul className="space-y-1.5 border-t border-white/10 pt-2">
                  {comments.map((c) => (
                    <li key={c.id} className="flex items-center gap-2 text-sm">
                      {c.author && <Avatar emoji={c.author.emoji} color={c.author.color} photo={c.author.photoUrl} size={22} />}
                      <span className="font-bold">{c.author?.name ?? 'Alguien'}:</span>
                      <span className="min-w-0 flex-1 truncate text-white/80">{c.text}</span>
                      <button
                        className="text-xs text-white/40 underline"
                        onClick={async () => {
                          if (!confirm('¿Borrar este comentario?')) return;
                          await api(`/api/admin/timeline?commentId=${c.id}`, { method: 'DELETE' });
                          await reload();
                        }}
                      >
                        Borrar
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          );
        })}
      </div>
    </main>
  );
}
