-- ───── Datos "sobre mí": cada integrante los completa en su perfil y sirven de pistas para los juegos ─────
create table if not exists about_fields (
  id serial primary key,
  -- Lo que se le pregunta al integrante
  prompt text not null,
  -- Cómo se muestra como pista; {} se reemplaza por la respuesta. Ej: "Nació en {}"
  clue text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists about_answers (
  field_id int not null references about_fields(id) on delete cascade,
  member_id int not null references members(id) on delete cascade,
  value text not null default '',
  updated_at timestamptz not null default now(),
  primary key (field_id, member_id)
);

-- ───── Juegos de la fiesta (Adivina quién es, y los que vengan) ─────
create table if not exists party_games (
  id serial primary key,
  kind text not null,
  status text not null default 'playing' check (status in ('playing', 'finished')),
  -- Estado propio de cada tipo de juego (pistas, persona elegida, etc.). Nunca se manda entero a los celulares.
  state jsonb not null default '{}'::jsonb,
  winner_id int references members(id) on delete set null,
  points int not null default 1,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

create table if not exists party_game_guesses (
  game_id int not null references party_games(id) on delete cascade,
  member_id int not null references members(id) on delete cascade,
  choice int not null,
  correct boolean not null default false,
  at timestamptz not null default now(),
  -- Un solo intento por persona y juego
  primary key (game_id, member_id)
);

alter table about_fields enable row level security;
alter table about_answers enable row level security;
alter table party_games enable row level security;
alter table party_game_guesses enable row level security;

insert into about_fields (prompt, clue, sort_order)
select * from (values
  ('¿Dónde naciste?', 'Nació en {}', 1),
  ('¿Cuál es tu comida favorita?', 'Su comida favorita es {}', 2),
  ('¿A qué le tienes miedo?', 'Le tiene miedo a {}', 3),
  ('¿Cuál es tu película o serie favorita?', 'Su película o serie favorita es {}', 4),
  ('¿A qué te dedicas o qué estudias?', 'Se dedica a {}', 5),
  ('¿Qué te gusta hacer en tu tiempo libre?', 'En su tiempo libre le gusta {}', 6),
  ('¿Qué lugar sueñas con conocer?', 'Sueña con conocer {}', 7),
  ('¿Cuál es tu talento oculto?', 'Su talento oculto: {}', 8),
  ('¿Cómo te decían de chico/a?', 'De chico/a le decían {}', 9),
  ('¿De qué equipo eres hincha (o qué deporte te gusta)?', 'Es hincha de {}', 10),
  ('¿Cuál fue tu canción del año?', 'Su canción del año fue {}', 11),
  ('Cuéntanos un dato curioso tuyo que pocos saben', 'Dato curioso: {}', 12)
) as v(prompt, clue, sort_order)
where not exists (select 1 from about_fields);
