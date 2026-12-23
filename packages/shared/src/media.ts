import { z } from 'zod';

/** Contenido "oficial" que se busca en APIs externas (Deezer, TMDB, IGDB/RAWG). */
export const MEDIA_KINDS = ['track', 'artist', 'movie', 'tv', 'game'] as const;
export type MediaKind = (typeof MEDIA_KINDS)[number];

export const MEDIA_KIND_INFO: Record<MediaKind, { label: string; placeholder: string; source: string }> = {
  track: { label: 'Canciones', placeholder: 'Busca una canción o artista', source: 'Deezer' },
  artist: { label: 'Artistas', placeholder: 'Busca un artista', source: 'Deezer' },
  movie: { label: 'Películas', placeholder: 'Busca una película', source: 'TMDB' },
  tv: { label: 'Series', placeholder: 'Busca una serie', source: 'TMDB' },
  game: { label: 'Videojuegos', placeholder: 'Busca un juego', source: 'IGDB' },
};

export interface MediaItem {
  kind: MediaKind;
  source: 'deezer' | 'tmdb' | 'igdb' | 'rawg';
  /** id en la fuente externa */
  id: string;
  title: string;
  /** artista, año, plataformas… */
  subtitle: string;
  year: number | null;
  /** carátula / póster / portada */
  image: string | null;
  /** imagen horizontal grande (backdrop de TMDB, captura del juego) */
  wide: string | null;
  /** fragmento de 30 s (solo canciones de Deezer) */
  preview: string | null;
}

/** Solo aceptamos imágenes y audios de los CDN oficiales (nadie puede colar links raros). */
export const MEDIA_HOSTS = [
  'image.tmdb.org',
  'images.igdb.com',
  'media.rawg.io',
  'e-cdns-images.dzcdn.net',
  'cdn-images.dzcdn.net',
  'cdns-images.dzcdn.net',
  'api.deezer.com',
  'cdns-preview-0.dzcdn.net',
];
export function isMediaUrl(url: string | null | undefined): boolean {
  if (!url) return true;
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:') return false;
    return MEDIA_HOSTS.includes(u.hostname) || /^cdns-preview-[0-9a-f]\.dzcdn\.net$/.test(u.hostname) || /\.dzcdn\.net$/.test(u.hostname);
  } catch {
    return false;
  }
}

const mediaUrl = z.string().max(600).nullable().refine(isMediaUrl, 'Imagen no permitida');
export const mediaItemSchema = z.object({
  kind: z.enum(MEDIA_KINDS),
  source: z.enum(['deezer', 'tmdb', 'igdb', 'rawg']),
  id: z.string().trim().min(1).max(40).regex(/^[\w-]+$/),
  title: z.string().trim().min(1).max(140),
  subtitle: z.string().trim().max(160),
  year: z.number().int().min(1800).max(2100).nullable(),
  image: mediaUrl,
  wide: mediaUrl,
  preview: mediaUrl,
});

/** Texto que se guarda junto a la ficha (lo que se muestra si no hay imagen, y lo que usan las pistas). */
export function mediaLabel(m: Pick<MediaItem, 'kind' | 'title' | 'subtitle'>): string {
  return m.kind === 'track' && m.subtitle ? `${m.title} – ${m.subtitle}` : m.title;
}

/** JSON de una ficha para guardarla en la base. */
export const toJsonMedia = (m: MediaItem | null | undefined) => JSON.stringify(m ?? null);
