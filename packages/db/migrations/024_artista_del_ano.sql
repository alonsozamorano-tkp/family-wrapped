-- Premio "Artista del año": nominaciones buscando artistas en Deezer (igual que Película/Serie/Juego del año).
insert into categories (title, description, emoji, section, mode, phase, option_kind, members_can_nominate,
  max_nominations, max_votes, allow_self_vote, allow_comments, sort_order, media_kind)
select 'Artista del año', 'El artista que más sonó en la familia este año. Nomina buscándolo con el +.', '🎤',
  'awards', 'vote', 'voting', 'text', true, 20, 1, true, false, 503, 'artist'
where not exists (select 1 from categories where media_kind = 'artist');
