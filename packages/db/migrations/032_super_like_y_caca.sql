-- Super like (2 por persona, para nominaciones creativas) y caca (ilimitadas, para las malas).
-- Una persona deja a lo más una reacción por nominación (o super like o caca).
create table if not exists option_reactions (
  option_id int not null references options(id) on delete cascade,
  member_id int not null references members(id) on delete cascade,
  kind text not null check (kind in ('super', 'poop')),
  created_at timestamptz not null default now(),
  primary key (option_id, member_id)
);
create index if not exists option_reactions_member_idx on option_reactions (member_id, kind);
