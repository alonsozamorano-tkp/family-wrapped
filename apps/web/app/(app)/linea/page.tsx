'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { TimelineCommentItem, TimelineEvent, TimelineIdea } from '@fw/shared';
import { Avatar } from '@/components/Avatar';
import { CommentsBox, EventForm, formatDay, Heart, IdeaCard, MONTHS, Sheet, TimelineCard } from '@/components/timeline/TimelineParts';
import { BackLink, cn, ErrorBox, Loading } from '@/components/ui';
import { api, useApi } from '@/lib/client';

type Panel = { kind: 'add'; idea?: TimelineIdea } | { kind: 'edit'; e: TimelineEvent } | { kind: 'detail'; id: number; focusComment?: boolean } | null;

const monthKey = (date: string) => date.slice(0, 7); // YYYY-MM
const monthLabel = (key: string) => {
  const [y, m] = key.split('-').map(Number);
  return `${MONTHS[(m ?? 1) - 1]}${y && y !== 2026 ? ` ${y}` : ''}`;
};

/** Detalle: foto grande, likes y comentarios. */
function Detail({ id, focusComment, onClose, onChanged, onEdit }: { id: number; focusComment?: boolean; onClose: () => void; onChanged: () => void; onEdit: (e: TimelineEvent) => void }) {
  const { data, error, setData } = useApi<{ event: TimelineEvent; comments: TimelineCommentItem[] }>(`/api/timeline/${id}`);
  if (error && !data) return <ErrorBox message={error} />;
  if (!data) return <Loading />;
  const e = data.event;
  async function like() {
    const r = await api<{ liked: boolean }>(`/api/timeline/${id}/like`, { method: 'POST' });
    setData((d) => (d ? { ...d, event: { ...d.event, likedByMe: r.liked, likes: d.event.likes + (r.liked ? 1 : -1) } } : d));
    onChanged();
  }
  return (
    <div className="space-y-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={e.photoUrl} alt="" className="max-h-[55dvh] w-full rounded-[18px] object-contain" />
      <div>
        <span className="inline-flex rounded-lg bg-[#1ED760] px-2 py-0.5 text-xs font-extrabold text-black">{formatDay(e.date)}</span>
        <h2 className="mt-1 text-2xl font-black leading-tight">{e.title}</h2>
        {e.author && (
          <p className="mt-1 flex items-center gap-1.5 text-sm text-white/55">
            <Avatar emoji={e.author.emoji} color={e.author.color} photo={e.author.photoUrl} size={20} /> Lo subió {e.author.name}
          </p>
        )}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={like}
          className={cn(
            'flex items-center gap-1.5 rounded-[12px] px-4 py-2 font-extrabold transition active:scale-90',
            e.likedByMe ? 'bg-[#F037A5]/15 text-[#F037A5]' : 'bg-white/5',
          )}
        >
          <Heart filled={e.likedByMe} /> {e.likes} {e.likes === 1 ? 'like' : 'likes'}
        </button>
        <span className="flex-1" />
        {e.mine && (
          <button type="button" onClick={() => onEdit(e)} className="text-sm font-bold text-white/60 underline">
            Editar
          </button>
        )}
        <button type="button" onClick={onClose} className="text-sm font-bold text-white/60">
          Cerrar
        </button>
      </div>
      <h3 className="font-extrabold">Comentarios</h3>
      <CommentsBox eventId={id} initial={data.comments} autoFocus={focusComment} onCount={() => onChanged()} />
    </div>
  );
}

export default function TimelinePage() {
  const { data, error, reload, setData } = useApi<{ events: TimelineEvent[]; ideas?: TimelineIdea[] }>('/api/timeline');
  const [panel, setPanel] = useState<Panel>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const [showBubble, setShowBubble] = useState(false);
  const bubbleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const groups = useMemo(() => {
    const map = new Map<string, TimelineEvent[]>();
    for (const e of data?.events ?? []) map.set(monthKey(e.date), [...(map.get(monthKey(e.date)) ?? []), e]);
    return [...map.entries()];
  }, [data]);

  // El riel de la derecha marca el mes que se está viendo.
  useEffect(() => {
    if (!groups.length) return;
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((x) => x.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) setCurrent((visible.target as HTMLElement).dataset.month ?? null);
      },
      { rootMargin: '-30% 0px -60% 0px' },
    );
    document.querySelectorAll('[data-month]').forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [groups]);

  // Mientras haces scroll aparece una burbuja con el mes.
  useEffect(() => {
    const onScroll = () => {
      setShowBubble(true);
      if (bubbleTimer.current) clearTimeout(bubbleTimer.current);
      bubbleTimer.current = setTimeout(() => setShowBubble(false), 900);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  async function like(e: TimelineEvent) {
    // Optimista: se pinta al tiro
    setData((d) => (d ? { ...d, events: d.events.map((x) => (x.id === e.id ? { ...x, likedByMe: !x.likedByMe, likes: x.likes + (x.likedByMe ? -1 : 1) } : x)) } : d));
    try {
      await api(`/api/timeline/${e.id}/like`, { method: 'POST' });
    } catch {
      void reload();
    }
  }

  return (
    <main className="pb-24 pr-7">
      <BackLink href="/inicio" />
      <header className="mb-5 mt-4">
        <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#1ED760]">{data.events.length} momentos</p>
        <h1 className="text-3xl font-black leading-tight">Nuestro 2026</h1>
        <p className="mt-1 text-sm text-white/60">Los momentos importantes del 2026. Dale like, comenta y suma los tuyos con el +.</p>
      </header>

      <IdeaCard ideas={data.ideas ?? []} onUse={(idea) => setPanel({ kind: 'add', idea })} />

      {groups.length === 0 && <p className="py-10 text-center text-white/50">Todavía no hay momentos. ¡Agrega el primero con el +!</p>}

      <div className="space-y-8">
        {groups.map(([key, events]) => (
          <section key={key} id={`m-${key}`} data-month={key} className="scroll-mt-4 space-y-2">
            <h2 className="sticky top-0 z-10 -mx-1 bg-black/85 px-1 py-2 text-xl font-black backdrop-blur">{monthLabel(key)}</h2>
            {events.map((e) => (
              <TimelineCard
                key={e.id}
                e={e}
                onLike={() => like(e)}
                onComment={() => setPanel({ kind: 'detail', id: e.id, focusComment: true })}
                onOpen={() => setPanel({ kind: 'detail', id: e.id })}
              />
            ))}
          </section>
        ))}
      </div>

      {/* Riel de meses a la derecha (toca para saltar) */}
      {groups.length > 1 && (
        <nav className="fixed right-1 top-1/2 z-20 flex -translate-y-1/2 flex-col gap-1 rounded-full bg-black/60 px-1 py-2 backdrop-blur">
          {groups.map(([key]) => (
            <button
              key={key}
              type="button"
              onClick={() => document.getElementById(`m-${key}`)?.scrollIntoView({ behavior: 'smooth' })}
              className={cn('rounded-full px-1.5 py-1 text-[10px] font-extrabold', current === key ? 'bg-[#1ED760] text-black' : 'text-white/55')}
            >
              {monthLabel(key).slice(0, 3)}
            </button>
          ))}
        </nav>
      )}
      {current && (
        <div
          className={cn(
            'pointer-events-none fixed right-12 top-1/2 z-20 -translate-y-1/2 rounded-[14px] bg-[#1ED760] px-4 py-2 text-lg font-black text-black shadow-xl transition-opacity duration-300',
            showBubble ? 'opacity-100' : 'opacity-0',
          )}
        >
          {monthLabel(current)}
        </div>
      )}

      <button
        type="button"
        onClick={() => setPanel({ kind: 'add' })}
        aria-label="Agregar momento"
        className="fw-b-selected fixed bottom-6 z-30 flex h-16 w-16 items-center justify-center rounded-[18px] text-4xl font-black leading-none shadow-[0_8px_30px_rgba(0,0,0,0.6)] transition active:scale-90"
        style={{ right: 'max(2.5rem, calc(50vw - 14rem + 2.5rem))' }}
      >
        +
      </button>

      {panel && (
        <Sheet onClose={() => setPanel(null)}>
          {panel.kind === 'add' && (
            <>
              <h2 className="mb-4 text-2xl font-black">{panel.idea ? `${panel.idea.emoji} ${panel.idea.prompt}` : 'Nuevo momento'}</h2>
              <EventForm
                initial={panel.idea ? { title: '', date: panel.idea.date, photoUrl: '' } : undefined}
                titlePlaceholder={panel.idea?.example}
                onCancel={() => setPanel(null)}
                onSave={async (v) => {
                  await api('/api/timeline', { body: v });
                  setPanel(null);
                  await reload();
                  setTimeout(() => document.getElementById(`m-${monthKey(v.date)}`)?.scrollIntoView({ behavior: 'smooth' }), 200);
                }}
              />
            </>
          )}
          {panel.kind === 'edit' && (
            <>
              <h2 className="mb-4 text-2xl font-black">Editar momento</h2>
              <EventForm
                initial={{ title: panel.e.title, date: panel.e.date, photoUrl: panel.e.photoUrl }}
                onCancel={() => setPanel({ kind: 'detail', id: panel.e.id })}
                onSave={async (v) => {
                  await api(`/api/timeline/${panel.e.id}`, { method: 'PATCH', body: v });
                  setPanel({ kind: 'detail', id: panel.e.id });
                  await reload();
                }}
                onDelete={async () => {
                  await api(`/api/timeline/${panel.e.id}`, { method: 'DELETE' });
                  setPanel(null);
                  await reload();
                }}
              />
            </>
          )}
          {panel.kind === 'detail' && (
            <Detail
              key={panel.id}
              id={panel.id}
              focusComment={panel.focusComment}
              onClose={() => setPanel(null)}
              onChanged={() => void reload()}
              onEdit={(e) => setPanel({ kind: 'edit', e })}
            />
          )}
        </Sheet>
      )}
    </main>
  );
}
