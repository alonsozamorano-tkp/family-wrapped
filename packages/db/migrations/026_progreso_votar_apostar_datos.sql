-- ═════════ Progreso de cada integrante (barra del inicio) ═════════
-- Ahora solo cuenta: VOTAR, APOSTAR y COMPLETAR DATOS (Yo y Mis números). Nominar no cuenta,
-- y la música y la foto tampoco (antes sí, y las apuestas no contaban).
--   · votar:   1 por cada premio abierto que tenga candidatos
--   · apostar: 1 por cada premio abierto con candidatos
--              + 1 por cada pregunta de número de Mis números que se apuesta (se revela en la fiesta)
--   · datos:   1 por cada pregunta de Yo o Mis números
-- Todas valen lo mismo. Si no hay nada que hacer, el progreso es 100.
create or replace function member_completion(mid int) returns int language sql stable as $$
  with cats as (
    select c.id from categories c
    where not c.is_demo and c.phase <> 'revealed'
      and exists (select 1 from options o where o.category_id = c.id)
  ), qs as (
    select q.id, q.kind, q.in_party, q.phase from profile_questions q
    where not q.is_demo and q.phase <> 'draft'
  ), bet_qs as (
    select id from qs where kind = 'number' and in_party and phase <> 'revealed'
  ), t as (
    select
      (select count(*) from cats) as n_cats,
      (select count(*) from cats where exists (select 1 from votes v where v.category_id = cats.id and v.member_id = mid)) as voted,
      (select count(*) from cats where exists (
        select 1 from bets b where b.member_id = mid and b.target_kind = 'category' and b.target_id = cats.id)) as bet_cats,
      (select count(*) from bet_qs) as n_bet_qs,
      (select count(*) from bet_qs where exists (
        select 1 from bets b where b.member_id = mid and b.target_kind = 'question' and b.target_id = bet_qs.id)) as bet_qs_done,
      (select count(*) from qs) as n_qs,
      (select count(*) from qs where exists (
        select 1 from profile_answers a where a.question_id = qs.id and a.member_id = mid
          and (a.value_num is not null or a.value_text <> ''))) as answered
  )
  select case when n_cats * 2 + n_bet_qs + n_qs = 0 then 100
    else least(100, round(100.0 * (voted + bet_cats + bet_qs_done + answered) / (n_cats * 2 + n_bet_qs + n_qs)))::int end
  from t
$$;

-- Apostar ahora mueve el progreso; la música y las fotos ya no.
drop trigger if exists completion_bets on bets;
create trigger completion_bets after insert or update or delete on bets
  for each row execute function trg_completion_member();
drop trigger if exists completion_music on music_entries;
drop trigger if exists completion_photos on member_photos;

-- Si una pregunta cambia de tipo o deja de revelarse en la fiesta, cambia el total de apuestas.
drop trigger if exists completion_questions on profile_questions;
create trigger completion_questions after insert or delete or update of phase, kind, in_party on profile_questions
  for each statement execute function trg_completion_all();

-- Ajuste para todos con la fórmula nueva
update members set completion = member_completion(id);
