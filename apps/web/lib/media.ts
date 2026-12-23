import { mediaCache } from '@fw/db';
import { isMediaUrl, type MediaItem, type MediaKind } from '@fw/shared';
import { ApiError } from './api';

/**
 * Búsqueda en APIs externas. Todo pasa por el servidor: las claves nunca llegan al celular
 * y cada búsqueda se guarda unos días en la base (media_cache) para casi no llamar a las APIs.
 *   música → Deezer (sin clave) · películas y series → TMDB · juegos → IGDB (Twitch) o RAWG
 */

const CACHE_HOURS = 72;
const TIMEOUT_MS = 5000;

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS), cache: 'no-store' });
  if (!res.ok) throw new Error(`${new URL(url).hostname} respondió ${res.status}`);
  return (await res.json()) as T;
}

const yearOf = (d: string | null | undefined) => {
  const y = d ? Number(String(d).slice(0, 4)) : NaN;
  return Number.isFinite(y) && y > 1800 ? y : null;
};
const safe = (u: string | null | undefined) => (u && isMediaUrl(u) ? u : null);
const clip = (s: string | null | undefined, n: number) => (s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

// ───────────── Deezer (música) ─────────────

type DeezerTrack = { id: number; title: string; preview?: string; artist?: { name?: string }; album?: { cover_medium?: string; cover_xl?: string } };
type DeezerArtist = { id: number; name: string; picture_medium?: string; picture_xl?: string; nb_fan?: number };

async function deezer(kind: 'track' | 'artist', q: string): Promise<MediaItem[]> {
  const url = `https://api.deezer.com/search/${kind}?q=${encodeURIComponent(q)}&limit=8`;
  const r = await getJson<{ data?: (DeezerTrack & DeezerArtist)[]; error?: { message?: string } }>(url);
  if (r.error) throw new Error(`Deezer: ${r.error.message ?? 'error'}`);
  return (r.data ?? []).map((d) =>
    kind === 'track'
      ? {
          kind, source: 'deezer' as const, id: String(d.id), title: clip(d.title, 140), subtitle: clip(d.artist?.name, 160), year: null,
          image: safe(d.album?.cover_medium), wide: safe(d.album?.cover_xl), preview: safe(d.preview),
        }
      : {
          kind, source: 'deezer' as const, id: String(d.id), title: clip(d.name, 140),
          subtitle: d.nb_fan ? `${d.nb_fan.toLocaleString('es-CL')} fans` : '', year: null,
          image: safe(d.picture_medium), wide: safe(d.picture_xl), preview: null,
        },
  );
}

// ───────────── TMDB (películas y series) ─────────────

type TmdbResult = { id: number; title?: string; name?: string; release_date?: string; first_air_date?: string; poster_path?: string | null; backdrop_path?: string | null };

async function tmdb(kind: 'movie' | 'tv', q: string): Promise<MediaItem[]> {
  const token = process.env.TMDB_READ_TOKEN?.trim();
  const key = process.env.TMDB_API_KEY?.trim();
  if (!token && !key) throw new ApiError(503, 'La búsqueda de películas y series todavía no está configurada (falta la clave de TMDB)');
  const params = new URLSearchParams({ query: q, language: 'es-CL', include_adult: 'false', page: '1' });
  if (!token && key) params.set('api_key', key);
  const r = await getJson<{ results?: TmdbResult[] }>(`https://api.themoviedb.org/3/search/${kind}?${params}`, {
    headers: token ? { Authorization: `Bearer ${token}`, accept: 'application/json' } : { accept: 'application/json' },
  });
  return (r.results ?? []).slice(0, 8).map((d) => {
    const year = yearOf(kind === 'movie' ? d.release_date : d.first_air_date);
    return {
      kind, source: 'tmdb' as const, id: String(d.id), title: clip(kind === 'movie' ? d.title : d.name, 140),
      subtitle: year ? String(year) : '', year,
      image: d.poster_path ? `https://image.tmdb.org/t/p/w342${d.poster_path}` : null,
      wide: d.backdrop_path ? `https://image.tmdb.org/t/p/w1280${d.backdrop_path}` : null,
      preview: null,
    };
  });
}

// ───────────── IGDB / RAWG (juegos) ─────────────

async function twitchToken(): Promise<string> {
  const cached = await mediaCache.get<{ token: string; expiresAt: number }>('twitch:token', 24 * 30);
  if (cached && cached.expiresAt > Date.now() + 3600_000) return cached.token;
  const id = process.env.TWITCH_CLIENT_ID!.trim();
  const secret = process.env.TWITCH_CLIENT_SECRET!.trim();
  const params = new URLSearchParams({ client_id: id, client_secret: secret, grant_type: 'client_credentials' });
  const r = await getJson<{ access_token: string; expires_in: number }>(`https://id.twitch.tv/oauth2/token?${params}`, { method: 'POST' });
  await mediaCache.set('twitch:token', { token: r.access_token, expiresAt: Date.now() + r.expires_in * 1000 });
  return r.access_token;
}

type IgdbGame = {
  id: number; name: string; first_release_date?: number; cover?: { image_id?: string };
  screenshots?: { image_id?: string }[]; artworks?: { image_id?: string }[]; platforms?: { abbreviation?: string; name?: string }[];
};
type RawgGame = { id: number; name: string; released?: string | null; background_image?: string | null; parent_platforms?: { platform: { name: string } }[] };

const igdbImg = (size: string, idImg?: string) => (idImg ? `https://images.igdb.com/igdb/image/upload/t_${size}/${idImg}.jpg` : null);

async function games(q: string): Promise<MediaItem[]> {
  if (process.env.TWITCH_CLIENT_ID && process.env.TWITCH_CLIENT_SECRET) {
    const token = await twitchToken();
    const body = `search "${q.replace(/["\\]/g, ' ')}"; fields name,first_release_date,cover.image_id,screenshots.image_id,artworks.image_id,platforms.abbreviation,platforms.name; where version_parent = null; limit 8;`;
    const r = await getJson<IgdbGame[]>('https://api.igdb.com/v4/games', {
      method: 'POST',
      headers: { 'Client-ID': process.env.TWITCH_CLIENT_ID.trim(), Authorization: `Bearer ${token}`, 'Content-Type': 'text/plain' },
      body,
    });
    return r.map((g) => {
      const year = g.first_release_date ? new Date(g.first_release_date * 1000).getUTCFullYear() : null;
      const plats = (g.platforms ?? []).map((p) => p.abbreviation || p.name).filter(Boolean).slice(0, 3).join(', ');
      return {
        kind: 'game' as const, source: 'igdb' as const, id: String(g.id), title: clip(g.name, 140),
        subtitle: clip([year, plats].filter(Boolean).join(' · '), 160), year,
        image: igdbImg('cover_big', g.cover?.image_id),
        wide: igdbImg('screenshot_big', g.artworks?.[0]?.image_id ?? g.screenshots?.[0]?.image_id),
        preview: null,
      };
    });
  }
  const key = process.env.RAWG_API_KEY?.trim();
  if (!key) throw new ApiError(503, 'La búsqueda de juegos todavía no está configurada (faltan las claves de Twitch/IGDB)');
  const params = new URLSearchParams({ key, search: q, page_size: '8' });
  const r = await getJson<{ results?: RawgGame[] }>(`https://api.rawg.io/api/games?${params}`);
  return (r.results ?? []).map((g) => {
    const year = yearOf(g.released);
    const plats = (g.parent_platforms ?? []).map((p) => p.platform.name).slice(0, 3).join(', ');
    return {
      kind: 'game' as const, source: 'rawg' as const, id: String(g.id), title: clip(g.name, 140),
      subtitle: clip([year, plats].filter(Boolean).join(' · '), 160), year,
      image: safe(g.background_image), wide: safe(g.background_image), preview: null,
    };
  });
}

// ───────────── Entrada única ─────────────

export async function searchMedia(kind: MediaKind, rawQuery: string): Promise<MediaItem[]> {
  const q = rawQuery.replace(/\s+/g, ' ').trim().slice(0, 80);
  if (q.length < 2) return [];
  const cacheKey = `${kind}:${q.toLowerCase()}`;
  const cached = await mediaCache.get<MediaItem[]>(cacheKey, CACHE_HOURS);
  if (cached) return cached;
  let items: MediaItem[];
  try {
    items =
      kind === 'track' || kind === 'artist' ? await deezer(kind, q)
      : kind === 'movie' || kind === 'tv' ? await tmdb(kind, q)
      : await games(q);
  } catch (e) {
    if (e instanceof ApiError) throw e;
    console.error('[media] búsqueda falló', kind, (e as Error).message);
    throw new ApiError(502, 'La búsqueda no respondió. Intenta de nuevo en un momento.');
  }
  items = items.filter((m) => m.title);
  await mediaCache.set(cacheKey, items);
  return items;
}

/** Qué búsquedas están configuradas (para el admin). */
export function mediaStatus() {
  return {
    music: true,
    movies: !!(process.env.TMDB_READ_TOKEN || process.env.TMDB_API_KEY),
    games: process.env.TWITCH_CLIENT_ID && process.env.TWITCH_CLIENT_SECRET ? 'igdb' : process.env.RAWG_API_KEY ? 'rawg' : null,
  };
}
