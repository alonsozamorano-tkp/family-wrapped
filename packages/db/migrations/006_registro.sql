-- Registro de peticiones con error o lentas (servidor y celulares), para revisar desde /admin/registro.
create table if not exists request_logs (
  id bigserial primary key,
  at timestamptz not null default now(),
  source text not null check (source in ('server', 'client')),
  level text not null default 'error' check (level in ('error', 'slow', 'info')),
  method text not null default '',
  path text not null default '',
  status int,
  ms int,
  member_id int references members(id) on delete set null,
  message text not null default '',
  detail text not null default '',
  user_agent text not null default ''
);
create index if not exists request_logs_at_idx on request_logs (at desc);
alter table request_logs enable row level security;
