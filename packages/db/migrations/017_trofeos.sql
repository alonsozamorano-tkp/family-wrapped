-- Trofeos (logros): también se pueden ganar en juegos, y se marca cuándo se mostraron
-- en la tele (cada trofeo se muestra una sola vez en toda la fiesta).
alter table achievements drop constraint if exists achievements_ref_kind_check;
alter table achievements add constraint achievements_ref_kind_check check (ref_kind in ('category', 'question', 'game', 'round'));
alter table achievements add column if not exists shown_at timestamptz;
