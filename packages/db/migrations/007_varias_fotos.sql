-- Cada integrante puede tener varias fotos. Donde se muestra su foto, se elige una al azar.
create table if not exists member_photos (
  id serial primary key,
  member_id int not null references members(id) on delete cascade,
  url text not null,
  created_at timestamptz not null default now(),
  unique (member_id, url)
);
create index if not exists member_photos_member_idx on member_photos (member_id);
alter table member_photos enable row level security;

-- La foto que ya tenían pasa a ser la primera de su galería.
insert into member_photos (member_id, url)
select id, photo_url from members where photo_url is not null and photo_url <> ''
on conflict do nothing;

-- Foto al azar de un integrante. Cambia cada 3 minutos (no en cada recarga, para que la
-- pantalla no parpadee) y `salt` permite que distintos lugares muestren fotos distintas.
create or replace function member_photo(mid int, salt text default '') returns text
language sql stable as $$
  select coalesce(
    (select p.url from member_photos p where p.member_id = mid
      order by md5(p.id::text || '-' || salt || '-' || floor(extract(epoch from now()) / 180)::text) limit 1),
    (select m.photo_url from members m where m.id = mid)
  )
$$;
