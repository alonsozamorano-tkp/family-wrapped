-- Nueva galería de fotos predeterminadas: portada de la tarjeta "Nuestro 2026".
alter table default_photos drop constraint if exists default_photos_kind_check;
alter table default_photos add constraint default_photos_kind_check check (kind in ('family', 'numbers', 'timeline'));
