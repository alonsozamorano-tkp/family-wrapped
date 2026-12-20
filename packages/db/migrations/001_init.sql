-- Esquema inicial de Familia Wrapped.
-- Se usan columnas text + CHECK en vez de tipos enum para que sea fácil agregar valores después.

create table members (
  id serial primary key,
  name text not null unique,
  emoji text not null default '🙂',
  color text not null default '#1db954',
  sort_order int not null default 0,
  pin_hash text,
  failed_attempts int not null default 0,
  locked_until timestamptz,
  session_version int not null default 0,
  created_at timestamptz not null default now()
);

create table categories (
  id serial primary key,
  title text not null,
  description text not null default '',
  emoji text not null default '🏆',
  mode text not null default 'vote' check (mode in ('vote', 'ranking', 'swipe', 'rating')),
  phase text not null default 'draft' check (phase in ('draft', 'nominating', 'voting', 'closed', 'revealed')),
  option_kind text not null default 'member' check (option_kind in ('member', 'text')),
  members_can_nominate boolean not null default true,
  max_nominations int not null default 3,
  max_votes int not null default 1,
  allow_self_vote boolean not null default false,
  allow_comments boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- Opciones de una categoría. Pueden ser un integrante (member_id) o un texto libre.
create table options (
  id serial primary key,
  category_id int not null references categories(id) on delete cascade,
  label text not null,
  description text not null default '',
  image_url text,
  member_id int references members(id) on delete cascade,
  created_by int references members(id) on delete set null, -- null = la creó el admin
  created_at timestamptz not null default now(),
  unique (category_id, member_id)
);
create unique index options_text_unique on options (category_id, lower(label)) where member_id is null;
create index options_category_idx on options (category_id);

-- Quién nominó qué opción y por qué.
create table nominations (
  option_id int not null references options(id) on delete cascade,
  member_id int not null references members(id) on delete cascade,
  reason text not null default '',
  created_at timestamptz not null default now(),
  primary key (option_id, member_id)
);

-- Votos. "value" depende del modo:
--   vote = 1 · ranking = posición (1 es el mejor) · swipe = 1 like / 0 nope · rating = 1..5
create table votes (
  category_id int not null references categories(id) on delete cascade,
  option_id int not null references options(id) on delete cascade,
  member_id int not null references members(id) on delete cascade,
  value int not null,
  created_at timestamptz not null default now(),
  primary key (category_id, member_id, option_id)
);
create index votes_option_idx on votes (option_id);

create table comments (
  id serial primary key,
  category_id int not null references categories(id) on delete cascade,
  option_id int references options(id) on delete cascade,
  member_id int not null references members(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);
create index comments_category_idx on comments (category_id, created_at desc);

create table music_entries (
  member_id int primary key references members(id) on delete cascade,
  minutes int,
  top_artists jsonb not null default '[]'::jsonb,
  top_songs jsonb not null default '[]'::jsonb,
  top_genre text not null default '',
  note text not null default '',
  updated_at timestamptz not null default now()
);

-- Estado global (una sola fila): fiesta bloqueada/liberada y qué muestra la pantalla grande.
create table app_state (
  id int primary key default 1 check (id = 1),
  party_unlocked boolean not null default false,
  party_at timestamptz,
  screen jsonb not null default '{"type":"welcome"}'::jsonb,
  updated_at timestamptz not null default now()
);
insert into app_state (id) values (1);

-- Rondas de juego durante la fiesta.
create table game_rounds (
  id serial primary key,
  kind text not null check (kind in ('music', 'predict', 'custom')),
  prompt text not null,
  detail jsonb not null default '{}'::jsonb,
  choices jsonb not null default '[]'::jsonb,
  correct_choice int,            -- null = encuesta sin respuesta correcta
  excluded_member_id int references members(id) on delete set null,
  status text not null default 'open' check (status in ('open', 'closed', 'revealed')),
  points int not null default 1,
  created_at timestamptz not null default now()
);

create table game_answers (
  round_id int not null references game_rounds(id) on delete cascade,
  member_id int not null references members(id) on delete cascade,
  choice int not null,
  created_at timestamptz not null default now(),
  primary key (round_id, member_id)
);

-- En Supabase, las tablas de "public" quedan expuestas por su API REST.
-- Activamos RLS sin políticas: esa API no ve nada, y nuestra app (que se conecta
-- directo como dueña de las tablas) sigue funcionando normal.
alter table members enable row level security;
alter table categories enable row level security;
alter table options enable row level security;
alter table nominations enable row level security;
alter table votes enable row level security;
alter table comments enable row level security;
alter table music_entries enable row level security;
alter table app_state enable row level security;
alter table game_rounds enable row level security;
alter table game_answers enable row level security;
