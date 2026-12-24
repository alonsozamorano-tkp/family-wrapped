-- Foto(s) de "Claude foto": se muestran en el anuncio "JUEGO CLAUDITO" antes de cada juego.
alter table default_photos drop constraint if exists default_photos_kind_check;
alter table default_photos add constraint default_photos_kind_check check (kind in ('family', 'numbers', 'timeline', 'kitty', 'claude'));
