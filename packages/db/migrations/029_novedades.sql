-- Novedades: qué vio cada integrante y cuándo (una fila por cosa: 'cat:<id>' o 'timeline').
-- Con esto sabemos qué categorías son nuevas para él y cuántas opciones aparecieron desde su última visita.
create table if not exists member_seen (
  member_id int not null references members(id) on delete cascade,
  key text not null,
  seen_at timestamptz not null default now(),
  primary key (member_id, key)
);
create index if not exists options_category_created on options (category_id, created_at);
create index if not exists timeline_events_created on timeline_events (created_at);

-- Punto de partida: todo lo que existe hoy cuenta como "ya visto" (solo lo que venga después es novedad).
insert into member_seen (member_id, key)
select m.id, 'cat:' || c.id from members m cross join categories c
on conflict do nothing;
insert into member_seen (member_id, key) select id, 'timeline' from members on conflict do nothing;
