-- ═════════ "Yo del 2026": todo lo del perfil en un solo lugar ═════════
-- Las preguntas del perfil se agrupan en secciones:
--   basic = información básica (dónde naciste, cumpleaños…)
--   year  = mi año (lo que marcó el 2026)
--   fun   = lo entretenido (cuántas fiestas, éxitos, cosas no tan lindas…)
-- clue    = cómo se muestra como pista en "Adivina quién es" ({} = respuesta). Vacío = no se usa de pista.
-- in_party = si se revela como ronda en la fiesta (los datos básicos solo sirven de pistas).
alter table profile_questions add column if not exists section text not null default 'fun'
  check (section in ('basic', 'year', 'fun'));
alter table profile_questions add column if not exists clue text not null default '';
alter table profile_questions add column if not exists in_party boolean not null default true;

alter table profile_questions drop constraint if exists profile_questions_kind_check;
alter table profile_questions add constraint profile_questions_kind_check
  check (kind in ('number', 'text', 'choice', 'photo', 'date'));

-- Las "pistas sobre mí" pasan a ser preguntas de información básica (con sus respuestas).
alter table profile_questions add column if not exists legacy_about_id int;
insert into profile_questions (prompt, kind, unit, choices, phase, sort_order, section, clue, in_party, legacy_about_id)
select f.prompt, 'text', '', '[]'::jsonb, 'open', 100 + f.sort_order, 'basic', f.clue, false, f.id
from about_fields f;
insert into profile_answers (question_id, member_id, value_num, value_text, updated_at)
select q.id, a.member_id, null, a.value, a.updated_at
from about_answers a join profile_questions q on q.legacy_about_id = a.field_id
on conflict do nothing;
alter table profile_questions drop column legacy_about_id;
drop table if exists about_answers;
drop table if exists about_fields;

-- Algunas de esas van mejor en "Mi año" o "Lo entretenido" (y sí se juegan en la fiesta).
update profile_questions set section = 'year', in_party = true where section = 'basic' and prompt like '%canción del año%';
update profile_questions set section = 'fun', in_party = true where section = 'basic' and prompt like '%dato curioso%';

-- Preguntas de ejemplo que ya existían: a su sección y con pista.
update profile_questions set section = 'fun', clue = 'Fue a {} fiestas este año' where prompt like '¿A cuántas fiestas fuiste%';
update profile_questions set section = 'year', clue = 'Hizo {} viajes este año' where prompt like '¿Cuántos viajes hiciste%';
update profile_questions set section = 'fun', clue = 'Vio {} series o películas este año' where prompt like '¿Cuántas series o películas viste%';
update profile_questions set section = 'year', clue = 'Su serie o película del año: {}' where prompt = 'Tu serie o película del año';
update profile_questions set section = 'year', clue = 'Lo mejor que comió este año: {}' where prompt = 'La mejor comida que probaste este año';
update profile_questions set section = 'year', clue = 'Describe su 2026 como “{}”' where prompt = '¿Cómo describirías tu 2026?';
update profile_questions set section = 'year' where kind = 'photo';

-- Preguntas nuevas
insert into profile_questions (prompt, kind, unit, choices, phase, sort_order, section, clue, in_party)
select v.prompt, v.kind, v.unit, '[]'::jsonb, 'open', v.sort_order, v.section, v.clue, v.in_party
from (values
  ('¿Cuándo es tu cumpleaños?', 'date', '', 99, 'basic', 'Está de cumpleaños el {}', false),
  ('¿Cuál fue tu mayor logro o éxito del año?', 'text', '', 210, 'fun', 'Su mayor logro del año: {}', true),
  ('¿Qué fue lo peor que te pasó este año?', 'text', '', 211, 'fun', 'Lo peor de su año: {}', true),
  ('¿Cuál fue tu vergüenza del año?', 'text', '', 212, 'fun', 'Su vergüenza del año: {}', true),
  ('¿Cuántas veces te enfermaste este año?', 'number', 'veces', 213, 'fun', 'Se enfermó {} veces este año', true),
  ('¿Qué propósito de año nuevo cumpliste (o no)?', 'text', '', 214, 'fun', 'Sobre su propósito de año nuevo: {}', true),
  ('¿Qué aprendiste este año?', 'text', '', 215, 'year', 'Este año aprendió {}', true)
) as v(prompt, kind, unit, sort_order, section, clue, in_party)
where not exists (select 1 from profile_questions q where q.prompt = v.prompt);

-- ═════════ Completitud de cada integrante (barra de progreso del inicio) ═════════
-- Se guarda en members.completion y la actualizan triggers con cada voto, respuesta, música o foto.
-- Tareas: votar cada categoría abierta con candidatos, responder cada pregunta del perfil,
-- cargar la música y tener al menos una foto.
alter table members add column if not exists completion int not null default 0;

create or replace function member_completion(mid int) returns int language sql stable as $$
  with t as (
    select
      (select count(*) from categories c
        where c.phase <> 'revealed' and exists (select 1 from options o where o.category_id = c.id)) as cats,
      (select count(*) from categories c
        where c.phase <> 'revealed' and exists (select 1 from options o where o.category_id = c.id)
          and exists (select 1 from votes v where v.category_id = c.id and v.member_id = mid)) as cats_done,
      (select count(*) from profile_questions q where q.phase <> 'draft') as qs,
      (select count(*) from profile_answers a join profile_questions q on q.id = a.question_id
        where q.phase <> 'draft' and a.member_id = mid and (a.value_num is not null or a.value_text <> '')) as qs_done,
      (select count(*) from music_entries e
        where e.member_id = mid and (e.minutes is not null or jsonb_array_length(e.top_artists) > 0)) as music_done,
      (select (count(*) > 0)::int from member_photos p where p.member_id = mid) as photo_done
  )
  select case when cats + qs + 2 = 0 then 100
    else least(100, round(100.0 * (cats_done + qs_done + music_done + photo_done) / (cats + qs + 2)))::int end
  from t
$$;

-- Cambió algo de un integrante: recalculamos solo el suyo.
create or replace function trg_completion_member() returns trigger language plpgsql as $$
declare
  mid int;
begin
  if tg_op = 'DELETE' then mid := old.member_id; else mid := new.member_id; end if;
  update members set completion = member_completion(mid) where id = mid;
  if tg_op = 'UPDATE' and old.member_id is distinct from new.member_id then
    update members set completion = member_completion(old.member_id) where id = old.member_id;
  end if;
  return null;
end $$;

-- Cambió el total de tareas (categorías, opciones o preguntas): recalculamos a todos.
create or replace function trg_completion_all() returns trigger language plpgsql as $$
begin
  update members set completion = member_completion(id);
  return null;
end $$;

drop trigger if exists completion_votes on votes;
create trigger completion_votes after insert or update or delete on votes
  for each row execute function trg_completion_member();
drop trigger if exists completion_answers on profile_answers;
create trigger completion_answers after insert or update or delete on profile_answers
  for each row execute function trg_completion_member();
drop trigger if exists completion_music on music_entries;
create trigger completion_music after insert or update or delete on music_entries
  for each row execute function trg_completion_member();
drop trigger if exists completion_photos on member_photos;
create trigger completion_photos after insert or update or delete on member_photos
  for each row execute function trg_completion_member();

drop trigger if exists completion_categories on categories;
create trigger completion_categories after insert or delete or update of phase on categories
  for each statement execute function trg_completion_all();
drop trigger if exists completion_options on options;
create trigger completion_options after insert or delete on options
  for each statement execute function trg_completion_all();
drop trigger if exists completion_questions on profile_questions;
create trigger completion_questions after insert or delete or update of phase on profile_questions
  for each statement execute function trg_completion_all();

update members set completion = member_completion(id);
