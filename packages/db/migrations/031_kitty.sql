-- Galería de fotos de Kitty (dedicatoria en la presentación de la fiesta).
alter table default_photos drop constraint if exists default_photos_kind_check;
alter table default_photos add constraint default_photos_kind_check check (kind in ('family', 'numbers', 'timeline', 'kitty'));
