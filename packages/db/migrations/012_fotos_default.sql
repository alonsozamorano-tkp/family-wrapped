-- Fotos de la familia que sube el admin: portadas al azar (ej. la tarjeta "Premios" del inicio).
create table if not exists default_photos (
  id serial primary key,
  url text not null unique,
  created_at timestamptz not null default now()
);
alter table default_photos enable row level security;
