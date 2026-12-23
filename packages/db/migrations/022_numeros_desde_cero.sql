-- "Mis números del 2026" parte de cero (pedido del admin): se borran las preguntas actuales
-- (con sus respuestas y apuestas). Desde ahora se crean en Admin → Preguntas → Mis números,
-- y todas son de número. Corre una sola vez (queda registrada en _migrations).
delete from bets where target_kind = 'question'
  and target_id in (select id from profile_questions where section <> 'basic');
delete from profile_questions where section <> 'basic';
update members set completion = member_completion(id);
