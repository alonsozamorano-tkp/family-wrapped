-- Recalcular el progreso de todos con el contenido nuevo, y cubrir cambios que antes no lo gatillaban
-- (marcar un premio como de prueba o volver a abrir uno).
drop trigger if exists completion_categories on categories;
create trigger completion_categories after insert or delete or update of phase, is_demo on categories
  for each statement execute function trg_completion_all();
drop trigger if exists completion_questions on profile_questions;
create trigger completion_questions after insert or delete or update of phase, kind, in_party, is_demo on profile_questions
  for each statement execute function trg_completion_all();

update members set completion = member_completion(id);
