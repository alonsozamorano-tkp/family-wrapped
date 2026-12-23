'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { MEDIA_KIND_INFO, type MediaItem, type MediaKind } from '@fw/shared';
import { api } from '@/lib/client';
import { Input } from './ui';

/** Imagen de una ficha (carátula, póster o portada) con un cuadro de respaldo. */
export function MediaThumb({ item, size = 48, className = '' }: { item: Pick<MediaItem, 'image' | 'kind' | 'title'>; size?: number; className?: string }) {
  const tall = item.kind === 'movie' || item.kind === 'tv' || item.kind === 'game';
  const w = tall ? Math.round(size * 0.72) : size;
  const round = item.kind === 'artist' ? 'rounded-full' : 'rounded-lg';
  if (!item.image) {
    return (
      <span className={`inline-flex shrink-0 items-center justify-center bg-white/10 text-lg ${round} ${className}`} style={{ width: w, height: size }}>
        {item.kind === 'game' ? '🎮' : item.kind === 'movie' ? '🎬' : item.kind === 'tv' ? '📺' : '🎵'}
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={item.image} alt={item.title} loading="lazy" className={`shrink-0 object-cover ${round} ${className}`} style={{ width: w, height: size }} />;
}

/** Pie con la fuente de los datos (TMDB, Deezer, IGDB/RAWG piden atribución). */
export function MediaCredit({ kind, source }: { kind: MediaKind; source?: MediaItem['source'] }) {
  if (kind === 'movie' || kind === 'tv') {
    return (
      <p className="text-[11px] leading-snug text-white/40">
        Datos e imágenes de{' '}
        <a className="underline" href="https://www.themoviedb.org/" target="_blank" rel="noreferrer">
          TMDB
        </a>
        . This product uses the TMDB API but is not endorsed or certified by TMDB.
      </p>
    );
  }
  if (kind === 'game') {
    return source === 'rawg' ? (
      <p className="text-[11px] text-white/40">
        Datos de{' '}
        <a className="underline" href="https://rawg.io/" target="_blank" rel="noreferrer">
          RAWG
        </a>
      </p>
    ) : (
      <p className="text-[11px] text-white/40">
        Datos de{' '}
        <a className="underline" href="https://www.igdb.com/" target="_blank" rel="noreferrer">
          IGDB
        </a>
      </p>
    );
  }
  return (
    <p className="text-[11px] text-white/40">
      Música de{' '}
      <a className="underline" href="https://www.deezer.com/" target="_blank" rel="noreferrer">
        Deezer
      </a>
    </p>
  );
}

/** Botón para escuchar el pedacito de 30 s de una canción. */
export function PreviewButton({ url }: { url: string | null }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => () => audio.current?.pause(), []);
  if (!url) return null;
  return (
    <button
      type="button"
      aria-label={playing ? 'Pausar' : 'Escuchar'}
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1ED760] text-sm font-black text-black active:scale-90"
      onClick={(e) => {
        e.stopPropagation();
        if (!audio.current) {
          audio.current = new Audio(url);
          audio.current.onended = () => setPlaying(false);
        }
        if (playing) {
          audio.current.pause();
          setPlaying(false);
        } else {
          void audio.current.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
        }
      }}
    >
      {playing ? '❚❚' : '▶'}
    </button>
  );
}

/**
 * Buscador con resultados de una API (Deezer, TMDB o IGDB) a través de /api/media/search.
 * Se escribe, espera un poco y muestra las fichas; al tocar una se elige.
 */
export function MediaSearch({
  kind,
  onPick,
  autoFocus,
  placeholder,
  initialQuery = '',
  compact,
  onManual,
  empty,
}: {
  kind: MediaKind;
  onPick: (item: MediaItem) => void;
  autoFocus?: boolean;
  placeholder?: string;
  initialQuery?: string;
  compact?: boolean;
  /** si se pasa, permite guardar lo escrito sin elegir de la búsqueda */
  onManual?: (text: string) => void;
  /** lo que se muestra mientras no se ha escrito nada (ej. recomendaciones) */
  empty?: ReactNode;
}) {
  const [q, setQ] = useState(initialQuery);
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    const query = q.trim();
    if (query.length < 2) {
      setItems(null);
      setError(null);
      return;
    }
    const my = ++seq.current;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const r = await api<{ items: MediaItem[] }>(`/api/media/search?kind=${kind}&q=${encodeURIComponent(query)}`);
        if (my === seq.current) {
          setItems(Array.isArray(r?.items) ? r.items : []);
          setError(null);
        }
      } catch (e) {
        if (my === seq.current) setError((e as Error).message);
      } finally {
        if (my === seq.current) setLoading(false);
      }
    }, 450);
    return () => clearTimeout(t);
  }, [q, kind]);

  return (
    <div className="space-y-2">
      <div className="relative">
        <Input
          value={q}
          autoFocus={autoFocus}
          onChange={(e) => setQ(e.target.value)}
          maxLength={80}
          placeholder={placeholder ?? MEDIA_KIND_INFO[kind].placeholder}
          enterKeyHint="search"
        />
        {loading && <span className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-white/50">◌</span>}
      </div>
      {error && <p className="text-sm text-[#FF6B6B]">{error}</p>}
      {q.trim().length < 2 && empty}
      {onManual && q.trim().length >= 2 && (
        <button type="button" className="text-xs font-semibold text-white/50 underline" onClick={() => onManual(q.trim())}>
          No está en la lista: usar “{q.trim()}” así
        </button>
      )}
      {items && items.length === 0 && !loading && <p className="text-sm text-white/50">No encontramos nada con “{q.trim()}”. Prueba con otro nombre.</p>}
      {items && items.length > 0 && (
        <ul className={`space-y-1.5 overflow-y-auto ${compact ? 'max-h-64' : 'max-h-[45dvh]'}`}>
          {items.map((it) => (
            <li key={`${it.source}-${it.id}`}>
              <div
                role="button"
                tabIndex={0}
                onClick={() => onPick(it)}
                onKeyDown={(e) => e.key === 'Enter' && onPick(it)}
                className="flex w-full items-center gap-3 rounded-[14px] bg-white/5 p-2 text-left transition hover:bg-white/10 active:scale-[0.99]"
              >
                <MediaThumb item={it} size={compact ? 44 : 56} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{it.title}</span>
                  {it.subtitle && <span className="block truncate text-sm text-white/55">{it.subtitle}</span>}
                </span>
                {it.kind === 'track' && <PreviewButton url={it.preview} />}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Respuesta de una pregunta tipo "Canción": la ficha elegida o el buscador de Deezer. */
export function SongAnswer({
  text,
  media,
  disabled,
  onChange,
}: {
  text: string;
  media: MediaItem | null;
  disabled?: boolean;
  onChange: (v: { text: string; media: MediaItem | null }) => void;
}) {
  const [editing, setEditing] = useState(false);
  if ((text || media) && !editing) {
    return (
      <div className="space-y-2">
        <div className="flex items-center gap-3 rounded-[16px] bg-white/5 p-2.5">
          {media ? <MediaThumb item={media} size={64} /> : <span className="flex h-16 w-16 items-center justify-center rounded-lg bg-white/10 text-2xl">🎵</span>}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-lg font-black">{media?.title ?? text}</span>
            {media?.subtitle && <span className="block truncate text-sm text-white/55">{media.subtitle}</span>}
            {!media && <span className="block text-xs text-white/40">Escrita a mano · búscala para que tenga carátula</span>}
          </span>
          {media?.preview && <PreviewButton url={media.preview} />}
        </div>
        {!disabled && (
          <button type="button" className="text-sm font-bold text-white/60 underline" onClick={() => setEditing(true)}>
            Cambiar canción
          </button>
        )}
      </div>
    );
  }
  if (disabled) return <p className="text-sm text-white/50">Sin respuesta</p>;
  return (
    <div className="space-y-2">
      <MediaSearch
        kind="track"
        autoFocus={editing}
        initialQuery={editing && !media ? text : ''}
        placeholder="Busca tu canción"
        onPick={(m) => {
          onChange({ text: `${m.title} – ${m.subtitle}`.slice(0, 300), media: m });
          setEditing(false);
        }}
        onManual={(t) => {
          onChange({ text: t, media: null });
          setEditing(false);
        }}
      />
      <MediaCredit kind="track" />
    </div>
  );
}

function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/**
 * 9 recomendaciones del 2026 (las mejor valoradas en TMDB/IGDB, o el ranking de Deezer), al azar.
 * "Ver otras" baraja de nuevo sin volver a pedir nada al servidor. Lo ya nominado no aparece.
 */
export function MediaSuggestions({ kind, onPick, excludeIds = [], count = 9 }: { kind: MediaKind; onPick: (m: MediaItem) => void; excludeIds?: string[]; count?: number }) {
  const [pool, setPool] = useState<MediaItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [round, setRound] = useState(0);
  useEffect(() => {
    let alive = true;
    api<{ items: MediaItem[] }>(`/api/media/suggest?kind=${kind}`)
      .then((r) => alive && setPool(Array.isArray(r?.items) ? r.items : []))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [kind]);
  const exclude = excludeIds.join(',');
  const shown = useMemo(() => {
    const skip = new Set(exclude.split(','));
    return shuffle((Array.isArray(pool) ? pool : []).filter((m) => m && !skip.has(m.id))).slice(0, count);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pool, exclude, round, count]);

  if (failed) return null;
  const tall = kind === 'movie' || kind === 'tv' || kind === 'game';
  return (
    <div className="space-y-2 pt-1">
      <div className="flex items-center justify-between">
        <p className="text-sm font-extrabold text-white/80">{kind === 'track' || kind === 'artist' ? 'Lo más escuchado ahora' : 'Recomendados del 2026'}</p>
        {pool && pool.length > count && (
          <button type="button" className="text-xs font-bold text-white/55 underline" onClick={() => setRound((r) => r + 1)}>
            Ver otras
          </button>
        )}
      </div>
      {!pool ? (
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: count }, (_, i) => (
            <div key={i} className={`animate-pulse rounded-xl bg-white/5 ${tall ? 'aspect-[2/3]' : 'aspect-square'}`} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {shown.map((m) => (
            <button
              key={`${m.source}-${m.id}`}
              type="button"
              onClick={() => onPick(m)}
              className="group overflow-hidden rounded-xl bg-white/5 text-left transition active:scale-95"
            >
              {m.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.image} alt={m.title} loading="lazy" className={`w-full object-cover ${tall ? 'aspect-[2/3]' : 'aspect-square'}`} />
              ) : (
                <span className={`flex w-full items-center justify-center bg-white/10 text-3xl ${tall ? 'aspect-[2/3]' : 'aspect-square'}`}>🎬</span>
              )}
              <span className="block truncate px-1.5 py-1 text-xs font-bold">{m.title}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
