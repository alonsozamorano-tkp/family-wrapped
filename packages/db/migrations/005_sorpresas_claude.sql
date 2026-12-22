-- "Sorpresas Claude": preguntas que Claude genera al iniciar la fiesta a partir de las respuestas de la familia.

-- Ajustes editables desde el admin (prompt, cada cuántas categorías, cuántas preguntas…)
create table settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
alter table settings enable row level security;

-- Las sorpresas son rondas de juego de tipo 'ai'. Quedan "en cola" (queued) hasta que aparecen en la fiesta.
alter table game_rounds drop constraint game_rounds_kind_check;
alter table game_rounds add constraint game_rounds_kind_check check (kind in ('music', 'predict', 'custom', 'ai'));
alter table game_rounds drop constraint game_rounds_status_check;
alter table game_rounds add constraint game_rounds_status_check check (status in ('queued', 'open', 'closed', 'revealed'));
alter table game_rounds add column sort_order int not null default 0;
