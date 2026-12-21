-- Secciones de categorías, ficha "Mi año en datos", apuestas, sala de espera y reacciones.

-- 1) Secciones: 'awards' (Premios: personas o contenido) y 'family' (¿Quién es más probable que…?)
alter table categories add column section text not null default 'awards'
  check (section in ('awards', 'family'));

-- 2) Mi año en datos: preguntas que define el admin y respuestas de cada integrante
create table profile_questions (
  id serial primary key,
  prompt text not null,
  kind text not null default 'number' check (kind in ('number', 'text', 'choice')),
  unit text not null default '',
  choices jsonb not null default '[]'::jsonb,
  phase text not null default 'open' check (phase in ('draft', 'open', 'closed', 'revealed')),
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table profile_answers (
  question_id int not null references profile_questions(id) on delete cascade,
  member_id int not null references members(id) on delete cascade,
  value_num numeric,
  value_text text not null default '',
  updated_at timestamptz not null default now(),
  primary key (question_id, member_id)
);

-- 3) Apuestas: una por persona y por categoría/pregunta. Se pueden cambiar hasta que se libera la fiesta.
--    choice = id de la opción (categorías) o id del integrante (preguntas numéricas: quién tiene el valor más alto)
create table bets (
  member_id int not null references members(id) on delete cascade,
  target_kind text not null check (target_kind in ('category', 'question')),
  target_id int not null,
  choice int not null,
  updated_at timestamptz not null default now(),
  primary key (member_id, target_kind, target_id)
);
create index bets_target_idx on bets (target_kind, target_id);

-- 4) Fiesta en vivo: quién entró a la sala y reacciones con emojis
create table party_participants (
  member_id int primary key references members(id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);

create table reactions (
  id bigserial primary key,
  member_id int not null references members(id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now()
);
create index reactions_created_idx on reactions (created_at);

alter table profile_questions enable row level security;
alter table profile_answers enable row level security;
alter table bets enable row level security;
alter table party_participants enable row level security;
alter table reactions enable row level security;

-- Preguntas de ejemplo (el admin las edita en /admin/datos)
insert into profile_questions (prompt, kind, unit, sort_order) values
  ('¿A cuántas fiestas fuiste este año? (aprox.)', 'number', 'fiestas', 1),
  ('¿Cuántos viajes hiciste este año?', 'number', 'viajes', 2),
  ('¿Cuántas series o películas viste? (aprox.)', 'number', 'series/películas', 3),
  ('Tu serie o película del año', 'text', '', 4),
  ('La mejor comida que probaste este año', 'text', '', 5),
  ('¿Cómo describirías tu 2026?', 'choice', '', 6);
update profile_questions set choices = '["Increíble 🤩","Bueno 🙂","Movido 🎢","Para olvidar 🙈"]'::jsonb
  where prompt = '¿Cómo describirías tu 2026?';
