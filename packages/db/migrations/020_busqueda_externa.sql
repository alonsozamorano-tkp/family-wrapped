-- ═════════ Búsqueda en APIs externas (Deezer, TMDB, IGDB) ═════════
-- Caché de búsquedas (así las APIs casi no se llaman).
create table if not exists media_cache (
  key text primary key,
  data jsonb not null,
  created_at timestamptz not null default now()
);

-- Categorías cuyas nominaciones se eligen desde una búsqueda.
alter table categories add column if not exists media_kind text
  check (media_kind in ('track', 'artist', 'movie', 'tv', 'game'));

-- Opciones que vienen de una API: id externo (para no duplicar) y la ficha completa.
alter table options add column if not exists external_id text;
alter table options add column if not exists media jsonb;
create unique index if not exists options_external_unique on options (category_id, external_id) where external_id is not null;

-- Respuestas con ficha (pregunta tipo "Canción").
alter table profile_answers add column if not exists value_media jsonb;
alter table profile_questions drop constraint if exists profile_questions_kind_check;
alter table profile_questions add constraint profile_questions_kind_check
  check (kind in ('number', 'text', 'choice', 'photo', 'date', 'song'));
update profile_questions set kind = 'song' where kind = 'text' and prompt ilike '%canción del año%';

-- Música de "Yo": fichas de los top artistas y canciones (alineadas con top_artists / top_songs).
alter table music_entries add column if not exists artists_media jsonb not null default '[]'::jsonb;
alter table music_entries add column if not exists songs_media jsonb not null default '[]'::jsonb;

-- Premios del año con nominaciones desde la búsqueda.
insert into categories (title, description, emoji, section, mode, phase, option_kind, members_can_nominate,
  max_nominations, max_votes, allow_self_vote, allow_comments, sort_order, media_kind)
select v.title, v.description, v.emoji, 'awards', 'vote', 'voting', 'text', true, 20, 1, true, false, v.sort_order, v.media_kind
from (values
  ('Película del año', 'La mejor película que vimos este año. Nomina buscándola con el +.', '🎬', 500, 'movie'),
  ('Serie del año', 'La serie que más nos enganchó. Nomina buscándola con el +.', '📺', 501, 'tv'),
  ('Juego del año', 'El videojuego del año. Nomina buscándolo con el +.', '🎮', 502, 'game')
) as v(title, description, emoji, sort_order, media_kind)
where not exists (select 1 from categories c where c.media_kind = v.media_kind);
