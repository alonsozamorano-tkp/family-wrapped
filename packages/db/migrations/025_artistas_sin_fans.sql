-- Los artistas ya no muestran "N fans": se limpia en las nominaciones y en la caché de búsquedas.
update options set description = '', media = jsonb_set(media, '{subtitle}', '""')
where media->>'kind' = 'artist';
delete from media_cache where key like 'artist:%';
