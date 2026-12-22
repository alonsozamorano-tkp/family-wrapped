-- Eventos de PRUEBA (para ensayar las animaciones de resultados). Se marcan con is_demo
-- y se borran con un botón del admin (con sus votos, apuestas y respuestas, en cascada).
-- No aparecen a los integrantes, no cuentan en su avance ni en las recomendaciones,
-- y en la fiesta solo salen si eliges "Solo eventos de prueba".
alter table categories add column if not exists is_demo boolean not null default false;
alter table profile_questions add column if not exists is_demo boolean not null default false;

create or replace function member_completion(mid int) returns int language sql stable as $$
  with t as (
    select
      (select count(*) from categories c
        where not c.is_demo and c.phase <> 'revealed' and exists (select 1 from options o where o.category_id = c.id)) as cats,
      (select count(*) from categories c
        where not c.is_demo and c.phase <> 'revealed' and exists (select 1 from options o where o.category_id = c.id)
          and exists (select 1 from votes v where v.category_id = c.id and v.member_id = mid)) as cats_done,
      (select count(*) from profile_questions q where not q.is_demo and q.phase <> 'draft') as qs,
      (select count(*) from profile_answers a join profile_questions q on q.id = a.question_id
        where not q.is_demo and q.phase <> 'draft' and a.member_id = mid and (a.value_num is not null or a.value_text <> '')) as qs_done,
      (select count(*) from music_entries e
        where e.member_id = mid and (e.minutes is not null or jsonb_array_length(e.top_artists) > 0)) as music_done,
      (select (count(*) > 0)::int from member_photos p where p.member_id = mid) as photo_done
  )
  select case when cats + qs + 2 = 0 then 100
    else least(100, round(100.0 * (cats_done + qs_done + music_done + photo_done) / (cats + qs + 2)))::int end
  from t
$$;
