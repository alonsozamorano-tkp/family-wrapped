-- Línea del año: eventos importantes que registra la familia (nombre, fecha y foto), con likes y comentarios.
create table if not exists timeline_events (
  id serial primary key,
  member_id int references members(id) on delete set null,
  title text not null,
  event_date date not null,
  photo_url text not null,
  created_at timestamptz not null default now()
);
create index if not exists timeline_events_date_idx on timeline_events (event_date, id);

create table if not exists timeline_likes (
  event_id int not null references timeline_events(id) on delete cascade,
  member_id int not null references members(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, member_id)
);

create table if not exists timeline_comments (
  id serial primary key,
  event_id int not null references timeline_events(id) on delete cascade,
  member_id int references members(id) on delete set null,
  text text not null,
  created_at timestamptz not null default now()
);
create index if not exists timeline_comments_event_idx on timeline_comments (event_id, id);

alter table timeline_events enable row level security;
alter table timeline_likes enable row level security;
alter table timeline_comments enable row level security;
