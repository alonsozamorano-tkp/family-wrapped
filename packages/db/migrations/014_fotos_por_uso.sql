-- Las fotos predeterminadas que sube el admin ahora tienen un uso:
--   family  = portada de "Premios" (y de categorías sin fotos de candidatos)
--   numbers = portada de "Mis números del 2026"
alter table default_photos add column if not exists kind text not null default 'family' check (kind in ('family', 'numbers'));

create or replace function category_cover(cid int) returns text language sql stable as $$
  select coalesce(
    (select coalesce(o.image_url, member_photo(o.member_id, cid::text)) from options o
      where o.category_id = cid and coalesce(o.image_url, member_photo(o.member_id, cid::text)) is not null
      order by md5(o.id::text || '-' || cid::text) limit 1),
    (select d.url from default_photos d where d.kind = 'family' order by md5(d.id::text || '-' || cid::text) limit 1)
  )
$$;
