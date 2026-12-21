-- Registro de imágenes subidas a Supabase Storage (bucket "images").
-- El archivo vive en Storage; aquí queda quién lo subió y cuánto pesa (para límites y estadísticas).
create table images (
  id text primary key,
  member_id int references members(id) on delete set null, -- null = la subió el admin
  path text not null,
  url text not null,
  mime text not null,
  bytes int not null,
  created_at timestamptz not null default now()
);
create index images_member_idx on images (member_id, created_at);
alter table images enable row level security;

-- Foto de perfil (si no tiene, se usa el emoji)
alter table members add column photo_url text;

-- Nuevo tipo de pregunta: foto
alter table profile_questions drop constraint profile_questions_kind_check;
alter table profile_questions add constraint profile_questions_kind_check
  check (kind in ('number', 'text', 'choice', 'photo'));

insert into profile_questions (prompt, kind, sort_order)
values ('Tu foto favorita del año 📸', 'photo', 7);
