-- Orden en que se revela cada cosa en la fiesta (para logros como "3 apuestas seguidas").
alter table categories add column if not exists revealed_at timestamptz;
alter table profile_questions add column if not exists revealed_at timestamptz;

create or replace function trg_revealed_at() returns trigger language plpgsql as $$
begin
  if new.phase = 'revealed' and (old.phase is distinct from 'revealed') then
    new.revealed_at := clock_timestamp();
  elsif new.phase <> 'revealed' then
    new.revealed_at := null;
  end if;
  return new;
end $$;

drop trigger if exists revealed_at_categories on categories;
create trigger revealed_at_categories before update of phase on categories
  for each row execute function trg_revealed_at();
drop trigger if exists revealed_at_questions on profile_questions;
create trigger revealed_at_questions before update of phase on profile_questions
  for each row execute function trg_revealed_at();

-- Logros de la fiesta: solo el primero (o los primeros, si empatan en el mismo momento) en conseguirlo.
create table if not exists achievements (
  key text not null,
  member_id int not null references members(id) on delete cascade,
  -- dónde se consiguió (para mostrarlo en ese momento en la tele y el celular)
  ref_kind text not null check (ref_kind in ('category', 'question')),
  ref_id int not null,
  at timestamptz not null default now(),
  primary key (key, member_id)
);
alter table achievements enable row level security;
